import { verifyAuthToken } from '$lib/server/api-helpers';
import { getCurrentGame } from '$lib/server/current-game';
import { joinGame } from '$lib/server/game';
import { consumeRateLimit, rateLimitedResponse, releaseRateLimit } from '$lib/server/rate-limit';
import { broadcastRoomUpdate } from '$lib/server/room-broadcast';
import { findInvitedGame } from '$lib/server/room-invite';
import type { InviteJoinFailure, InviteJoinSuccess } from '$lib/types/invite';
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

const headers = { 'Cache-Control': 'private, no-store' };
const succeed = (body: InviteJoinSuccess) => json(body, { headers });
const reject = (body: InviteJoinFailure, status: number) => json(body, { status, headers });

const INVALID: InviteJoinFailure = { reason: 'invalid', message: '邀請連結已失效' };
const JOIN_FAILURES: Record<string, 'invalid' | 'full' | 'started'> = {
	邀請連結已失效: 'invalid',
	遊戲不存在: 'invalid',
	房間已滿: 'full',
	'遊戲已開始，無法加入': 'started'
};

/** 用邀請連結加入房間，不需要房間密碼 */
export const POST: RequestHandler = async ({ request }) => {
	const auth = await verifyAuthToken(request);
	if ('error' in auth) return auth.error;
	const { user } = auth;

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return json({ message: '無效的 JSON 格式' }, { status: 400, headers });
	}
	const code = body && typeof body === 'object' && 'code' in body ? body.code : null;

	if (!consumeRateLimit(['joinUser', user.id])) return rateLimitedResponse();
	const game = await findInvitedGame(code);
	if (!game) return reject(INVALID, 404);
	releaseRateLimit(['joinUser', user.id]);

	const { roomName, status } = game;
	const current = await getCurrentGame(user.id);
	if (current?.id === game.id) return succeed({ roomName, status, joined: false });
	if (current) {
		return reject(
			{
				reason: 'otherRoom',
				message: '請先離開目前的房間',
				currentRoom: { roomName: current.roomName, status: current.status }
			},
			409
		);
	}

	try {
		await joinGame(game.id, user.id, String(code));
	} catch (error) {
		const message = error instanceof Error ? error.message : '';
		// 連點兩次時，另一個請求已經加入成功
		if (message === '玩家已在遊戲中') return succeed({ roomName, status, joined: false });
		const reason = JOIN_FAILURES[message];
		if (!reason) throw error;
		return reject({ reason, message }, reason === 'invalid' ? 404 : 409);
	}

	await broadcastRoomUpdate(game);
	return succeed({ roomName, status, joined: true });
};
