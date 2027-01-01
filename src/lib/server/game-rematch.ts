import { and, desc, eq, ne } from 'drizzle-orm';
import type { RematchState } from '$lib/types/rematch';
import { getArchivedRoomName } from '$lib/utils/roomPath';
import type { ActionTransaction } from './api-helpers';
import { db } from './db';
import { gamePlayers, games, type Game } from './db/schema';
import { joinGame } from './game';
import { isActiveMember, lockRoom, markPlayerLeft } from './game-room-membership';

type Executor = Pick<typeof db, 'select'>;

export class RematchError extends Error {
	constructor(
		message: string,
		readonly status: number
	) {
		super(message);
	}
}

async function isMember(gameId: string, userId: number, executor: Executor = db): Promise<boolean> {
	const players = await executor
		.select()
		.from(gamePlayers)
		.where(and(eq(gamePlayers.gameId, gameId), eq(gamePlayers.userId, userId)));
	return players.some(isActiveMember);
}

/**
 * 找出玩家剛玩完的那一局。
 * 原房號可能已經屬於新的一局，此時改找它接續的上一局。
 */
async function findEndedGame(roomName: string, userId: number): Promise<Game> {
	const [named] = await db.select().from(games).where(eq(games.roomName, roomName));
	if (!named) throw new RematchError('房間不存在', 404);

	let game: Game | undefined = named;
	if (named.status !== 'finished' || !(await isMember(named.id, userId))) {
		game = named.rematchOf
			? (await db.select().from(games).where(eq(games.id, named.rematchOf)))[0]
			: undefined;
		if (!game || !(await isMember(game.id, userId))) {
			throw new RematchError('您不在此房間中', 403);
		}
	}
	if (game.status !== 'finished') throw new RematchError('遊戲尚未結束', 409);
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
		canAction: true
	});
	return game;
}

/**
 * 開新局或加入已經開好的新局，不必再輸入密碼。
 * 同時離開上一局，之後原房主離開新局時，其他人才能再開一次。
 */
export async function enterRematch(roomName: string, userId: number) {
	let endedId: string;
	try {
		endedId = (await findEndedGame(roomName, userId)).id;
	} catch (error) {
		const joined = await findJoinedRematch(roomName, userId);
		if (joined) return { game: joined, created: false, endedRoomName: roomName };
		throw error;
	}
	const result = await db.transaction(async (tx) => {
		// 鎖住上一局，同時按下時只會開出一局
		const room = await lockRoom(tx, endedId);
		if (!room) throw new RematchError('房間不存在', 404);
		const player = room.players.find((p) => p.userId === userId && isActiveMember(p));
		const existing = await findRematch(tx, endedId);
		// 連按兩次時，前一次請求可能已經把他移到新局
		if (existing && (player || (await isMember(existing.id, userId, tx)))) {
			return { game: existing, created: false, endedRoomName: room.game.roomName };
		}
		if (!player) throw new RematchError('您不在此房間中', 403);
		if (!canCreate(room.players, userId)) {
			throw new RematchError('請等房主按「再玩一局」', 403);
		}
		const game = await createRematch(tx, room.game, userId);
		await markPlayerLeft(tx, player.id, new Date());
		const [ended] = await tx.select().from(games).where(eq(games.id, endedId));
		return { game, created: true, endedRoomName: ended.roomName };
	});

	if (!result.created) {
		try {
			await joinGame(result.game.id, userId);
		} catch (error) {
			const message = error instanceof Error ? error.message : '';
			if (message === '遊戲已開始，無法加入' || message === '房間已滿') {
				throw new RematchError(message, 409);
			}
			// 重複送出時已經在新局裡，視為成功
			if (message !== '玩家已在遊戲中') throw error;
		}
		await db.transaction(async (tx) => {
			const room = await lockRoom(tx, endedId);
			const player = room?.players.find((p) => p.userId === userId);
			if (player && isActiveMember(player)) await markPlayerLeft(tx, player.id, new Date());
		});
	}
	return result;
}
