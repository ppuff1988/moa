import { eq } from 'drizzle-orm';
import type { ActionTransaction } from './api-helpers';
import { MIN_PLAYERS } from './constants';
import { gamePlayers, games, type Game, type GamePlayer } from './db/schema';
import { OFFLINE_SINCE } from './player-presence';

export const isActiveMember = (player: GamePlayer) =>
	player.roomPresence === 'active' && player.leftAt === null;

/** 依 game → players 的順序鎖定；所有房間異動都由此取得最新狀態。 */
export async function lockRoom(tx: ActionTransaction, gameId: string) {
	const [game] = await tx.select().from(games).where(eq(games.id, gameId)).for('update');
	if (!game) return null;
	const players = await tx
		.select()
		.from(gamePlayers)
		.where(eq(gamePlayers.gameId, gameId))
		.for('update');
	return { game, players };
}

/** 標記離房但保留紀錄，供終止或進行中的遊戲使用。 */
export async function markPlayerLeft(tx: ActionTransaction, playerId: number, now: Date) {
	await tx
		.update(gamePlayers)
		.set({
			isOnline: false,
			offlineSince: OFFLINE_SINCE,
			roomPresence: 'left',
			leftAt: now,
			lastActiveAt: now
		})
		.where(eq(gamePlayers.id, playerId));
}

/**
 * 移除等待或選角中的一名成員，主動離房與踢人共用。
 * 人數不足時終止遊戲，其他成員保留房間資格；否則刪除席位並要求全員重新選角。
 */
export async function removeLobbyMember(
	tx: ActionTransaction,
	game: Game,
	players: GamePlayer[],
	departing: GamePlayer,
	now: Date
) {
	const remaining = players.filter((p) => p.id !== departing.id && isActiveMember(p));
	const terminated =
		remaining.length === 0 || (game.status === 'selecting' && remaining.length < MIN_PLAYERS);

	if (terminated) {
		await markPlayerLeft(tx, departing.id, now);
	} else {
		await tx.delete(gamePlayers).where(eq(gamePlayers.id, departing.id));
		if (game.status === 'selecting') {
			// 顏色受 UNIQUE(game_id, color) 限制，必須連同準備狀態一起釋出。
			await tx
				.update(gamePlayers)
				.set({ isReady: false, roleId: null, color: null, colorCode: null })
				.where(eq(gamePlayers.gameId, game.id));
		}
	}

	await tx
		.update(games)
		.set({
			playerCount: remaining.length,
			updatedAt: now,
			...(terminated ? { status: 'terminated' as const, finishedAt: now } : {})
		})
		.where(eq(games.id, game.id));

	return { remaining, terminated };
}
