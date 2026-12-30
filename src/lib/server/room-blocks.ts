import { eq, inArray } from 'drizzle-orm';
import type { BlockedPlayer } from '$lib/types/public-room';
import { db } from './db';
import { games, user, type Game } from './db/schema';
import { RoomError } from './room-error';

/** 封鎖名單只有公開房的現任房主，在等人與選角時可以使用。 */
export function requireBlockManager(
	game: Pick<Game, 'hostId' | 'isPublic' | 'status'>,
	requesterId: number
) {
	if (game.hostId !== requesterId) throw new RoomError('只有房主可以執行此操作', 403);
	if (!game.isPublic) throw new RoomError('只有公開房可以封鎖玩家');
	if (game.status !== 'waiting' && game.status !== 'selecting') {
		throw new RoomError('遊戲已經開始', 409);
	}
}

export async function listBlockedPlayers(blockedUserIds: number[]): Promise<BlockedPlayer[]> {
	if (blockedUserIds.length === 0) return [];
	const players = await db
		.select({ userId: user.id, nickname: user.nickname })
		.from(user)
		.where(inArray(user.id, blockedUserIds));
	return players.sort(
		(a, b) => blockedUserIds.indexOf(a.userId) - blockedUserIds.indexOf(b.userId)
	);
}

/** 解除不在名單上的人也視為成功。 */
export async function unblockPlayer(gameId: string, requesterId: number, targetUserId: number) {
	await db.transaction(async (tx) => {
		const [game] = await tx.select().from(games).where(eq(games.id, gameId)).for('update');
		if (!game) throw new RoomError('房間不存在', 404);
		requireBlockManager(game, requesterId);
		await tx
			.update(games)
			.set({ blockedUserIds: game.blockedUserIds.filter((id) => id !== targetUserId) })
			.where(eq(games.id, gameId));
	});
}
