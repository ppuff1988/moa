import { eq } from 'drizzle-orm';
import { db } from './db';
import { games, user } from './db/schema';
import { isActiveMember, lockRoom, removeLobbyMember } from './game-room-membership';

type KickResult =
	| { ok: false; status: 400 | 403 | 404 | 409; message: string }
	| { ok: true; nickname: string; terminated: boolean };

interface KickRequest {
	gameId: string;
	requesterId: number;
	targetUserId: number;
	/** 房主看到的席位；對方移出後又重新加入時會改變，避免重複送出踢到新席位 */
	targetPlayerId?: number;
	/** 同時封鎖，只適用於公開房 */
	blockRejoin?: boolean;
}

/** 在鎖定房間後重查房主、階段與目標資格，讓人數、名單與終止狀態同時生效。 */
export async function kickRoomPlayer({
	gameId,
	requesterId,
	targetUserId,
	targetPlayerId,
	blockRejoin = false
}: KickRequest): Promise<KickResult> {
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
		if (targetPlayerId !== undefined && target.id !== targetPlayerId) {
			return { ok: false, status: 409, message: '玩家已重新加入，請再確認一次' };
		}
		if (blockRejoin && !game.isPublic) {
			return { ok: false, status: 400, message: '只有公開房可以封鎖玩家' };
		}

		const [targetUser] = await tx
			.select({ nickname: user.nickname })
			.from(user)
			.where(eq(user.id, targetUserId));
		const { terminated } = await removeLobbyMember(tx, game, players, target, new Date());
		if (blockRejoin && !game.blockedUserIds.includes(targetUserId)) {
			await tx
				.update(games)
				.set({ blockedUserIds: [...game.blockedUserIds, targetUserId] })
				.where(eq(games.id, gameId));
		}
		return { ok: true, nickname: targetUser.nickname, terminated };
	});
}
