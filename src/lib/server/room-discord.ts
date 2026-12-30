import { and, eq, isNull } from 'drizzle-orm';
import type { GameStatus } from '$lib/types/game';
import { db } from './db';
import { gamePlayers, games, user } from './db/schema';
import { RoomError } from './room-error';
import { lockAccount } from './room-seat';

/** 房間結束後不再提供連結。 */
export function requireOpenRoom(status: GameStatus) {
	if (status === 'finished' || status === 'terminated') {
		throw new RoomError('遊戲已結束', 409, 'GAME_ENDED');
	}
}

/** 更換房間連結，並記住為房主下次建房的預設值。 */
export async function updateDiscordInvite(
	gameId: string,
	requesterId: number,
	inviteUrl: string | null
) {
	await db.transaction(async (tx) => {
		await lockAccount(tx, requesterId);
		const [game] = await tx
			.select({ hostId: games.hostId, status: games.status, isPublic: games.isPublic })
			.from(games)
			.where(eq(games.id, gameId))
			.for('update');
		if (!game) throw new RoomError('房間不存在', 404);
		if (game.hostId !== requesterId) throw new RoomError('只有房主可以執行此操作', 403);
		const [member] = await tx
			.select({ id: gamePlayers.id })
			.from(gamePlayers)
			.where(
				and(
					eq(gamePlayers.gameId, gameId),
					eq(gamePlayers.userId, requesterId),
					eq(gamePlayers.roomPresence, 'active'),
					isNull(gamePlayers.leftAt)
				)
			);
		if (!member) throw new RoomError('您不在此房間中', 403);
		requireOpenRoom(game.status);
		if (game.isPublic && !inviteUrl) throw new RoomError('公開房必須保留一個邀請連結');

		await tx
			.update(games)
			.set({ discordInviteUrl: inviteUrl, updatedAt: new Date() })
			.where(eq(games.id, gameId));
		await tx
			.update(user)
			.set({ defaultDiscordInviteUrl: inviteUrl })
			.where(eq(user.id, requesterId));
	});
}
