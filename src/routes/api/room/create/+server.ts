import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { createRoom, generateUniqueRoomName } from '$lib/server/game';
import { verifyAuthToken } from '$lib/server/api-helpers';
import { consumeRateLimit, rateLimitedResponse, releaseRateLimit } from '$lib/server/rate-limit';
import { roomErrorResponse, RoomError, toRoomErrorResponse } from '$lib/server/room-error';
import { parseRoomSettings, type RoomSettings } from '$lib/server/room-settings';

export const POST: RequestHandler = async ({ request }) => {
	const authResult = await verifyAuthToken(request);
	if ('error' in authResult) {
		return authResult.error;
	}
	const { user } = authResult;

	let requestBody: unknown;
	try {
		requestBody = await request.json();
	} catch {
		return json({ message: '無效的 JSON 格式' }, { status: 400 });
	}

	let settings: RoomSettings;
	try {
		settings = parseRoomSettings(requestBody);
	} catch (error) {
		if (error instanceof RoomError) return roomErrorResponse(error);
		throw error;
	}

	if (settings.isPublic && !consumeRateLimit(['createPublicRoom', user.id])) {
		return rateLimitedResponse();
	}

	// 創建遊戲
	try {
		// 自動生成唯一的6碼數字房間名稱
		const roomName = await generateUniqueRoomName();
		const { game, player } = await createRoom({ roomName, hostId: user.id, ...settings });

		return json(
			{
				message: '創建房間成功',
				gameId: game.id,
				roomName: game.roomName,
				isPublic: game.isPublic,
				autoAssignRolesAndColors: game.autoAssignRolesAndColors,
				onlineVotingEnabled: game.onlineVotingEnabled,
				seatingMode: game.seatingMode,
				player
			},
			{ status: 201 }
		);
	} catch (error) {
		// 沒有建立成功就不計次
		if (settings.isPublic) releaseRateLimit(['createPublicRoom', user.id]);
		return toRoomErrorResponse(error, 'create-room', '創建房間失敗，請稍後再試');
	}
};
