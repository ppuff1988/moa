import { and, asc, desc, eq, isNull, lt, sql } from 'drizzle-orm';
import type { PublicRoom } from '$lib/types/public-room';
import { MAX_PLAYERS } from './constants';
import { db } from './db';
import { gamePlayers, games, user } from './db/schema';

const MAX_ROOMS = 50;

/** 可以加入的公開房；房主離線時只是隱藏，仍可用房號加入。只選取可公開的欄位。 */
export async function listPublicRooms(viewerId: number): Promise<PublicRoom[]> {
	const rooms = await db
		.select({
			roomName: games.roomName,
			hostNickname: user.nickname,
			playerCount: games.playerCount,
			autoAssignRolesAndColors: games.autoAssignRolesAndColors
		})
		.from(games)
		.innerJoin(user, eq(user.id, games.hostId))
		.innerJoin(
			gamePlayers,
			and(
				eq(gamePlayers.gameId, games.id),
				eq(gamePlayers.userId, games.hostId),
				eq(gamePlayers.roomPresence, 'active'),
				isNull(gamePlayers.leftAt),
				eq(gamePlayers.isOnline, true)
			)
		)
		.where(
			and(
				eq(games.isPublic, true),
				// 與 games_public_waiting_idx 的條件一致；參數化的狀態用不到部分索引
				sql`${games.status} = 'waiting'`,
				lt(games.playerCount, MAX_PLAYERS),
				sql`NOT (${viewerId} = ANY(${games.blockedUserIds}))`
			)
		)
		.orderBy(desc(games.playerCount), asc(games.createdAt), asc(games.id))
		.limit(MAX_ROOMS);
	return rooms.map((room) => ({ ...room, maxPlayers: MAX_PLAYERS }));
}
