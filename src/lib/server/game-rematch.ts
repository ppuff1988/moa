import { and, desc, eq, ne } from 'drizzle-orm';
import type { RematchState } from '$lib/types/rematch';
import { getArchivedRoomName } from '$lib/utils/roomPath';
import type { ActionTransaction } from './api-helpers';
import { db } from './db';
import { gamePlayers, games, type Game } from './db/schema';
import { joinGame } from './game';
import { isActiveMember, lockRoom, markPlayerLeft } from './game-room-membership';
import { DB_NOW } from './player-presence';
import { RoomError } from './room-error';
import { lockAccount, requireSingleSeat } from './room-seat';

type Executor = Pick<typeof db, 'select'>;

async function isMember(gameId: string, userId: number, executor: Executor = db): Promise<boolean> {
	const players = await executor
		.select()
		.from(gamePlayers)
		.where(and(eq(gamePlayers.gameId, gameId), eq(gamePlayers.userId, userId)));
	return players.some(isActiveMember);
}

/**
 * 找出玩家剛玩完、還留在裡面的那一局。
 * 原房號可能已經屬於後來的新局，所以沿著接續關係往回找，中間隔了幾局也找得到。
 */
async function findEndedGame(roomName: string, userId: number): Promise<Game> {
	let [game] = await db.select().from(games).where(eq(games.roomName, roomName));
	if (!game) throw new RoomError('房間不存在', 404);

	while (game.status !== 'finished' || !(await isMember(game.id, userId))) {
		const [previous]: Game[] = game.rematchOf
			? await db.select().from(games).where(eq(games.id, game.rematchOf))
			: [];
		if (!previous) throw new RoomError('您不在此房間中', 403);
		game = previous;
	}
	return game;
}

/** 新開的一局若在開始前就散場，視為沒開過，可以再開一次 */
async function findRematch(executor: Executor, gameId: string): Promise<Game | undefined> {
	const [rematch] = await executor
		.select()
		.from(games)
		.where(and(eq(games.rematchOf, gameId), ne(games.status, 'terminated')))
		.orderBy(desc(games.createdAt))
		.limit(1);
	return rematch;
}

/**
 * 找出玩家已經加入的新局。
 * 加入成功時上一局的席位就清掉了，若回應沒送達，重試要能認出他其實已經在新局裡。
 */
async function findJoinedRematch(roomName: string, userId: number): Promise<Game | undefined> {
	const [named] = await db.select().from(games).where(eq(games.roomName, roomName));
	if (!named) return undefined;
	// 封存名稱要找它的下一局，原房號則已經屬於新局本身
	const next = named.status === 'finished' ? await findRematch(db, named.id) : named;
	if (!next?.rematchOf || next.status === 'finished' || next.status === 'terminated') {
		return undefined;
	}
	return (await isMember(next.id, userId)) ? next : undefined;
}

const canCreate = (players: (typeof gamePlayers.$inferSelect)[], userId: number) => {
	const host = players.find((player) => player.isHost);
	return !host || host.userId === userId || !isActiveMember(host) || !host.isOnline;
};

export async function getRematchState(roomName: string, userId: number): Promise<RematchState> {
	const ended = await findEndedGame(roomName, userId);
	const rematch = await findRematch(db, ended.id);
	if (rematch) {
		return {
			status: rematch.status === 'waiting' ? 'open' : 'closed',
			canCreate: false,
			roomName: ended.roomName
		};
	}
	const players = await db.select().from(gamePlayers).where(eq(gamePlayers.gameId, ended.id));
	return { status: 'none', canCreate: canCreate(players, userId), roomName: ended.roomName };
}

/** 房號不能重複，先封存佔用中的那一局，再讓新的一局接手 */
async function createRematch(tx: ActionTransaction, ended: Game, userId: number): Promise<Game> {
	const [abandoned] = await tx
		.select()
		.from(games)
		.where(and(eq(games.rematchOf, ended.id), eq(games.status, 'terminated')))
		.orderBy(desc(games.createdAt))
		.limit(1);
	const holder = abandoned ?? ended;
	await tx
		.update(games)
		.set({ roomName: getArchivedRoomName(holder.roomName, holder.id) })
		.where(eq(games.id, holder.id));

	const now = new Date();
	const [game] = await tx
		.insert(games)
		.values({
			roomName: holder.roomName,
			roomPassword: ended.roomPassword,
			isPublic: ended.isPublic,
			discordInviteUrl: ended.discordInviteUrl,
			blockedUserIds: ended.blockedUserIds,
			hostId: userId,
			status: 'waiting',
			autoAssignRolesAndColors: ended.autoAssignRolesAndColors,
			onlineVotingEnabled: ended.onlineVotingEnabled,
			seatingMode: ended.seatingMode,
			playerCount: 1,
			totalScore: 0,
			rematchOf: ended.id,
			createdAt: now,
			updatedAt: now
		})
		.returning();
	await tx.insert(gamePlayers).values({
		gameId: game.id,
		userId,
		isHost: true,
		isReady: false,
		isOnline: false,
		offlineSince: DB_NOW,
		canAction: true
	});
	return game;
}

async function leaveEndedGame(gameId: string, userId: number) {
	await db.transaction(async (tx) => {
		const room = await lockRoom(tx, gameId);
		const player = room?.players.find((p) => p.userId === userId);
		if (player && isActiveMember(player)) await markPlayerLeft(tx, player.id, new Date());
	});
}

/**
 * 開新局或加入已經開好的新局，不必再輸入密碼。
 * 同時離開上一局，之後原房主離開新局時，其他人才能再開一次。
 */
export async function enterRematch(roomName: string, userId: number) {
	const joined = await findJoinedRematch(roomName, userId);
	if (joined?.rematchOf) {
		await leaveEndedGame(joined.rematchOf, userId);
		return { game: joined, created: false, endedRoomName: roomName };
	}

	const { id: endedId } = await findEndedGame(roomName, userId);
	const result = await db.transaction(async (tx) => {
		// 開新局會占席位，與建房、加入相同，先鎖帳號再鎖房間
		await lockAccount(tx, userId);
		// 鎖住上一局，同時按下時只會開出一局
		const room = await lockRoom(tx, endedId);
		if (!room) throw new RoomError('房間不存在', 404);
		const player = room.players.find((p) => p.userId === userId && isActiveMember(p));
		const existing = await findRematch(tx, endedId);
		// 連按兩次時，前一次請求可能已經把他移到新局
		if (existing && (player || (await isMember(existing.id, userId, tx)))) {
			return { game: existing, created: false, endedRoomName: room.game.roomName };
		}
		if (!player) throw new RoomError('您不在此房間中', 403);
		if (!canCreate(room.players, userId)) {
			throw new RoomError('請等房主按「再玩一局」', 403);
		}
		await requireSingleSeat(tx, userId, { isPublic: room.game.isPublic });
		const game = await createRematch(tx, room.game, userId);
		await markPlayerLeft(tx, player.id, new Date());
		const [ended] = await tx.select().from(games).where(eq(games.id, endedId));
		return { game, created: true, endedRoomName: ended.roomName };
	});

	if (!result.created) {
		try {
			await joinGame(result.game.id, userId);
		} catch (error) {
			// 重複送出時已經在新局裡，視為成功
			if (!(error instanceof RoomError) || error.code !== 'ALREADY_IN_ROOM') throw error;
		}
		await leaveEndedGame(endedId, userId);
	}
	return result;
}
