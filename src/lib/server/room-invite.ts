import { randomInt } from 'node:crypto';
import { and, eq, sql } from 'drizzle-orm';
import { db } from './db';
import { games, user } from './db/schema';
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

/** 取得房間目前的邀請代碼，沒有時產生；同時要求也只會留下一組。已開始的房間回傳 null。 */
export async function ensureInviteCode(gameId: string): Promise<string | null> {
	const [game] = await db
		.update(games)
		.set({ inviteCode: sql`coalesce(${games.inviteCode}, ${generateInviteCode()})` })
		.where(and(eq(games.id, gameId), eq(games.status, 'waiting')))
		.returning({ inviteCode: games.inviteCode });
	return game?.inviteCode ?? null;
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
