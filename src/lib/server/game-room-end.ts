import { and, eq, or, sql } from 'drizzle-orm';
import type { ActionTransaction } from './api-helpers';
import { db } from './db';
import { gamePlayers, games, type Game } from './db/schema';
import { isActiveMember, lockRoom } from './game-room-membership';
import { RoomError } from './room-error';

export const GAME_ENDED_REASON = '本局已結束，不計勝場。';

/** 離房或離線滿這麼久才算跑掉 */
const ABANDON_SECONDS = 180;
const abandonInterval = sql.raw(`INTERVAL '${ABANDON_SECONDS} seconds'`);

type Executor = Pick<typeof db, 'select'> | ActionTransaction;
type EndableGame = Pick<Game, 'id' | 'hostId' | 'isPublic' | 'status'>;

/** 時間一律由資料庫比較。left_at 沒有時區，內容是 UTC；offline_since 為 NULL 時不算離線。 */
async function findAbandonedUserIds(executor: Executor, gameId: string): Promise<number[]> {
	const rows = await executor
		.select({ userId: gamePlayers.userId })
		.from(gamePlayers)
		.where(
			and(
				eq(gamePlayers.gameId, gameId),
				or(
					and(
						eq(gamePlayers.roomPresence, 'left'),
						sql`${gamePlayers.leftAt} <= (NOW() AT TIME ZONE 'UTC') - ${abandonInterval}`
					),
					and(
						eq(gamePlayers.roomPresence, 'active'),
						eq(gamePlayers.isOnline, false),
						sql`${gamePlayers.offlineSince} <= NOW() - ${abandonInterval}`
					)
				)
			)
		);
	return rows.map((row) => row.userId);
}

/**
 * 有人跑掉時房主可以結束；房主自己跑掉時，其他在場玩家都可以。
 * 正在操作的人顯然在場，因此不把自己算成跑掉的人。
 */
export function getEndPermission(
	hostId: number,
	requesterId: number,
	abandonedUserIds: number[]
): 'allowed' | 'nobody-left' | 'not-host' {
	const abandoned = abandonedUserIds.filter((userId) => userId !== requesterId);
	if (abandoned.length === 0) return 'nobody-left';
	return requesterId === hostId || abandoned.includes(hostId) ? 'allowed' : 'not-host';
}

export async function canEndGame(game: EndableGame, requesterId: number): Promise<boolean> {
	if (!game.isPublic || game.status !== 'playing') return false;
	const abandoned = await findAbandonedUserIds(db, game.id);
	return getEndPermission(game.hostId, requesterId, abandoned) === 'allowed';
}

/** 提前結束公開局並保留歷史；終止的局不計入勝場。 */
export async function endGame(gameId: string, requesterId: number) {
	await db.transaction(async (tx) => {
		const room = await lockRoom(tx, gameId);
		if (!room) throw new RoomError('房間不存在', 404);
		const { game, players } = room;

		if (!players.some((p) => p.userId === requesterId && isActiveMember(p))) {
			throw new RoomError('您不在此房間中', 403);
		}
		if (!game.isPublic) throw new RoomError('只有公開房可以提前結束');
		if (game.status === 'finished' || game.status === 'terminated') {
			throw new RoomError('遊戲已結束', 409, 'GAME_ENDED');
		}
		if (game.status !== 'playing') throw new RoomError('遊戲尚未開始');

		const abandoned = await findAbandonedUserIds(tx, gameId);
		const permission = getEndPermission(game.hostId, requesterId, abandoned);
		if (permission === 'nobody-left') {
			throw new RoomError('玩家已回來，本局繼續', 409, 'END_NOT_ALLOWED');
		}
		if (permission === 'not-host') throw new RoomError('只有房主可以執行此操作', 403);

		const now = new Date();
		await tx
			.update(games)
			.set({ status: 'terminated', finishedAt: now, updatedAt: now })
			.where(eq(games.id, gameId));
	});
}
