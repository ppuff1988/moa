import { randomInt } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { db } from './db';
import { games, user } from './db/schema';
import { isActiveMember, lockRoom } from './game-room-membership';
import type { RoomInvite } from '$lib/types/invite';

/** 去掉容易看錯的 0／O、1／l／I；只用英數字，聊天軟體才會把整段辨識成連結 */
const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const CODE_LENGTH = 12;
const CODE_PATTERN = /^[0-9A-Za-z]{12}$/;

export function generateInviteCode(): string {
	return Array.from({ length: CODE_LENGTH }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
}

export function isInviteCode(value: unknown): value is string {
	return typeof value === 'string' && CODE_PATTERN.test(value);
}

type InviteCodeResult =
	{ ok: true; code: string } | { ok: false; status: 400 | 403 | 404; message: string };

/**
 * 取得房間目前的邀請代碼，沒有時產生；同時要求也只會留下一組。
 * 鎖定房間後重查資格，避免正在被踢出的玩家拿到換新後的代碼。
 */
export async function ensureInviteCode(gameId: string, userId: number): Promise<InviteCodeResult> {
	return db.transaction(async (tx) => {
		const room = await lockRoom(tx, gameId);
		if (!room) return { ok: false, status: 404, message: '房間不存在' };
		const { game, players } = room;

		const member = players.find((player) => player.userId === userId);
		if (!member || !isActiveMember(member)) {
			return { ok: false, status: 403, message: '您不在此房間中' };
		}
		if (game.status !== 'waiting') {
			return { ok: false, status: 400, message: '只能在等待階段執行此操作' };
		}
		if (game.inviteCode) return { ok: true, code: game.inviteCode };

		const code = generateInviteCode();
		await tx.update(games).set({ inviteCode: code }).where(eq(games.id, gameId));
		return { ok: true, code };
	});
}

/** 已結束的房間視為連結失效 */
export async function findInvitedGame(code: unknown) {
	if (!isInviteCode(code)) return null;
	const [game] = await db
		.select({
			id: games.id,
			roomName: games.roomName,
			status: games.status,
			hostNickname: user.nickname
		})
		.from(games)
		.innerJoin(user, eq(games.hostId, user.id))
		.where(eq(games.inviteCode, code))
		.limit(1);
	return game && game.status !== 'finished' && game.status !== 'terminated' ? game : null;
}

/** 拿到連結的人在登入前就能看到的資料 */
export async function getRoomInvite(code: unknown): Promise<RoomInvite | null> {
	const game = await findInvitedGame(code);
	return game && { roomName: game.roomName, hostNickname: game.hostNickname };
}

/** 登入或註冊頁要回到邀請連結時，取得顯示用的邀請內容 */
export async function getInviteForReturnPath(returnPath: string): Promise<RoomInvite | null> {
	const code = /^\/join\/([^/]+)$/.exec(returnPath)?.[1];
	return code ? getRoomInvite(code) : null;
}
