import { and, desc, eq, gt, inArray, isNull, type SQL } from 'drizzle-orm';
import { db } from './db';
import { gamePlayers, games } from './db/schema';

/** 結束後保留「回到上一局」的時間；之後從歷史戰績查看 */
const LAST_GAME_WINDOW_MS = 60 * 60 * 1000;

async function findLatestSeat(userId: number, filter: SQL | undefined) {
	const [game] = await db
		.select({
			id: games.id,
			roomName: games.roomName,
			status: games.status,
			playerCount: games.playerCount
		})
		.from(gamePlayers)
		.innerJoin(games, eq(gamePlayers.gameId, games.id))
		.where(
			and(
				eq(gamePlayers.userId, userId),
				eq(gamePlayers.roomPresence, 'active'),
				isNull(gamePlayers.leftAt),
				filter
			)
		)
		.orderBy(desc(games.createdAt))
		.limit(1);
	return game ?? null;
}

/** 玩家還沒結束的房間；同時在多間時取最新的一間。 */
export function getCurrentGame(userId: number) {
	return findLatestSeat(userId, inArray(games.status, ['waiting', 'selecting', 'playing']));
}

/** 剛結束、還沒離開的那一局，可以回去看結果或再玩一局。 */
export function getLastGame(userId: number) {
	return findLatestSeat(
		userId,
		and(
			eq(games.status, 'finished'),
			gt(games.finishedAt, new Date(Date.now() - LAST_GAME_WINDOW_MS))
		)
	);
}
