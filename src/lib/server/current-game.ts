import { and, desc, eq, isNull, ne, sql } from 'drizzle-orm';
import { db } from './db';
import { gamePlayers, games } from './db/schema';

/** 玩家目前的房間：未結束的優先，其次是最新的；提前終止的房間不能再回去，因此排除。 */
export async function getCurrentGame(userId: number) {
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
				ne(games.status, 'terminated')
			)
		)
		.orderBy(sql`${games.status} = 'finished'`, desc(games.createdAt))
		.limit(1);
	return game ?? null;
}
