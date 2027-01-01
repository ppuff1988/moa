import { verifyAuthToken } from '$lib/server/api-helpers';
import { db } from '$lib/server/db';
import { games } from '$lib/server/db/schema';
import { joinGame } from '$lib/server/game';
import { consumeRateLimit, rateLimitedResponse, releaseRateLimit } from '$lib/server/rate-limit';
import { broadcastRoomUpdate } from '$lib/server/room-broadcast';
import { json } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import type { RequestHandler } from './$types';

const JOIN_GAME_ERRORS = new Set([
	'遊戲不存在',
	'遊戲已開始，無法加入',
	'房間已滿',
	'玩家已在遊戲中',
	'用戶不存在'
]);

export const POST: RequestHandler = async ({ request }) => {
	const authResult = await verifyAuthToken(request);
	if ('error' in authResult) {
		return authResult.error;
	}
	const { user } = authResult;

	let requestBody;
	try {
		requestBody = await request.json();
	} catch {
		return json({ message: '無效的 JSON 格式' }, { status: 400 });
	}

	const { roomName, password } = requestBody;

	// 驗證輸入
	if (typeof roomName !== 'string' || !roomName || !password) {
		return json({ message: '請填寫房間名稱和密碼' }, { status: 400 });
	}

	// 房號與密碼都很短，限制猜測次數
	if (!consumeRateLimit(['joinUser', user.id])) return rateLimitedResponse();

	// 查找房間
	const [game] = await db.select().from(games).where(eq(games.roomName, roomName.trim())).limit(1);

	if (!game) {
		return json({ message: '房間不存在' }, { status: 404 });
	}

	// 驗證房間密碼
	if (game.roomPassword !== password) {
		return json({ message: '房間密碼錯誤' }, { status: 401 });
	}

	releaseRateLimit(['joinUser', user.id]);

	let newPlayer;
	try {
		newPlayer = await joinGame(game.id, user.id);
	} catch (error) {
		if (error instanceof Error && JOIN_GAME_ERRORS.has(error.message)) {
			const message = error.message === '玩家已在遊戲中' ? '您已經在房間中' : error.message;
			return json({ message }, { status: 400 });
		}
		throw error;
	}

	await broadcastRoomUpdate(game);

	return json({
		message: '成功加入房間',
		roomName: game.roomName,
		gameId: game.id,
		player: {
			id: newPlayer.id,
			userId: newPlayer.userId,
			nickname: newPlayer.nickname,
			avatar: newPlayer.avatar,
			isHost: newPlayer.isHost
		}
	});
};
