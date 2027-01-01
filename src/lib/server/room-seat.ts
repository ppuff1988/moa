import { and, eq, inArray, isNull, ne } from 'drizzle-orm';
import type { ActionTransaction } from './api-helpers';
import { gamePlayers, games, user } from './db/schema';
import { RoomError } from './room-error';

/**
 * 所有會占席位的入口都先鎖帳號，再依 game → players 鎖房間，讓同一人的請求依序執行。
 * 不可改用 FOR UPDATE：轉移房主寫入 host_id 時會鎖新房主的帳號列，兩者會互相等待。
 */
export async function lockAccount(tx: ActionTransaction, userId: number) {
	const [account] = await tx
		.select({ nickname: user.nickname, avatar: user.avatar })
		.from(user)
		.where(eq(user.id, userId))
		.limit(1)
		.for('no key update');
	if (!account) throw new RoomError('用戶不存在');
	return account;
}

/**
 * 目標或現有房間只要有一間是公開房，就只能待一間。暫時斷線仍占席位。
 * 必須先以 lockAccount 鎖定帳號。
 */
export async function requireSingleSeat(
	tx: ActionTransaction,
	userId: number,
	target: { id?: string; isPublic: boolean }
) {
	const [conflict] = await tx
		.select({ id: games.id })
		.from(gamePlayers)
		.innerJoin(games, eq(gamePlayers.gameId, games.id))
		.where(
			and(
				eq(gamePlayers.userId, userId),
				eq(gamePlayers.roomPresence, 'active'),
				isNull(gamePlayers.leftAt),
				inArray(games.status, ['waiting', 'selecting', 'playing']),
				target.id ? ne(games.id, target.id) : undefined,
				target.isPublic ? undefined : eq(games.isPublic, true)
			)
		)
		.limit(1);
	if (conflict) {
		throw new RoomError('你還在另一個房間，先離開才能加入', 409, 'IN_OTHER_ROOM');
	}
}
