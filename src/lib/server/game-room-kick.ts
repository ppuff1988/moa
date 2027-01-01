import { eq } from 'drizzle-orm';
import { db } from './db';
import { games, user } from './db/schema';
import { isActiveMember, lockRoom, removeLobbyMember } from './game-room-membership';

type KickResult =
	| { ok: false; status: 400 | 403 | 404; message: string }
	| { ok: true; nickname: string; terminated: boolean };

/** 在鎖定房間後重查房主、階段與目標資格，讓人數、名單與終止狀態同時生效。 */
export async function kickRoomPlayer(
	gameId: string,
	requesterId: number,
	targetUserId: number
): Promise<KickResult> {
	return db.transaction(async (tx) => {
		const room = await lockRoom(tx, gameId);
		if (!room) return { ok: false, status: 404, message: '房間不存在' };
		const { game, players } = room;

		const requester = players.find((p) => p.userId === requesterId);
		if (!requester || !isActiveMember(requester)) {
			return { ok: false, status: 403, message: '您不在此房間中' };
		}
		if (game.hostId !== requesterId) {
			return { ok: false, status: 403, message: '只有房主可以執行此操作' };
		}
		if (game.status !== 'waiting' && game.status !== 'selecting') {
			return { ok: false, status: 400, message: '只能在等待階段執行此操作' };
		}
		if (targetUserId === requesterId) {
			return { ok: false, status: 400, message: '不能踢出自己' };
		}
		const target = players.find((p) => p.userId === targetUserId);
		if (!target || !isActiveMember(target)) {
			return { ok: false, status: 404, message: '目標玩家不在房間中' };
		}

		const [targetUser] = await tx
			.select({ nickname: user.nickname })
			.from(user)
			.where(eq(user.id, targetUserId));
		const { terminated } = await removeLobbyMember(tx, game, players, target, new Date());
		// 舊的邀請連結一併失效，否則被踢出的人能直接回來
		await tx.update(games).set({ inviteCode: null }).where(eq(games.id, gameId));
		return { ok: true, nickname: targetUser.nickname, terminated };
	});
}
