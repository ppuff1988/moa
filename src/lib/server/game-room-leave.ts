import { error } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { db } from './db';
import { gamePlayers, games, user, type GamePlayer } from './db/schema';
import {
	isActiveMember,
	lockRoom,
	markPlayerLeft,
	removeLobbyMember
} from './game-room-membership';

const ALL_LEFT_REASON = '所有玩家已離開房間，遊戲已終止';
const INSUFFICIENT_PLAYERS_REASON = '由於人數不足，遊戲已強制結束';

/** 由最早加入的成員接任房主；同時加入時依席位 ID。 */
function pickNextHost(members: GamePlayer[]) {
	return members.reduce((first, member) => {
		const difference = (member.joinedAt?.getTime() ?? 0) - (first.joinedAt?.getTime() ?? 0);
		return difference < 0 || (difference === 0 && member.id < first.id) ? member : first;
	});
}

export async function leaveRoom(gameId: string, userId: number) {
	return db.transaction(async (tx) => {
		// Match join/start/settlement lock order so the last departure is atomic.
		const room = await lockRoom(tx, gameId);
		if (!room) error(404, '房間不存在');
		const { game, players } = room;
		const player = players.find((p) => p.userId === userId);
		if (!player) error(403, '您不在此房間中');
		const result = {
			status: game.status,
			endedReason: '',
			newHost: null as { userId: number; nickname: string } | null
		};
		if (!isActiveMember(player)) return result;

		const now = new Date();
		if (game.status === 'waiting' || game.status === 'selecting') {
			const { remaining, terminated } = await removeLobbyMember(tx, game, players, player, now);
			if (terminated) {
				return {
					...result,
					status: 'terminated' as const,
					endedReason: remaining.length === 0 ? ALL_LEFT_REASON : INSUFFICIENT_PLAYERS_REASON
				};
			}
			if (game.hostId === userId) {
				const newHost = pickNextHost(remaining);
				const [hostUser] = await tx.select().from(user).where(eq(user.id, newHost.userId));
				await tx.update(gamePlayers).set({ isHost: true }).where(eq(gamePlayers.id, newHost.id));
				await tx.update(games).set({ hostId: newHost.userId }).where(eq(games.id, gameId));
				result.newHost = { userId: newHost.userId, nickname: hostUser.nickname };
			}
			return result;
		}

		await markPlayerLeft(tx, player.id, now);
		if (game.status !== 'playing') return result;
		if (players.some((p) => p.id !== player.id && isActiveMember(p))) return result;

		await tx
			.update(games)
			.set({ status: 'terminated', finishedAt: now, updatedAt: now })
			.where(eq(games.id, gameId));
		return { ...result, status: 'terminated' as const, endedReason: ALL_LEFT_REASON };
	});
}
