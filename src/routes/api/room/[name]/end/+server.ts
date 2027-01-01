import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { verifyPlayerInRoom } from '$lib/server/api-helpers';
import { endGame, GAME_ENDED_REASON } from '$lib/server/game-room-end';
import { toRoomErrorResponse } from '$lib/server/room-error';
import { getSocketIO } from '$lib/server/socket';

// 房主跑掉或有人離房時也要能結束，因此不使用房主或全員在場的守衛；資格在鎖定後判斷。
export const POST: RequestHandler = async ({ request, params }) => {
	const verified = await verifyPlayerInRoom(request, params.name!);
	if ('error' in verified) return verified.error;
	const { game, user } = verified;

	try {
		await endGame(game.id, user.id);
	} catch (error) {
		return toRoomErrorResponse(error, 'end-game', '結束這局失敗，請稍後再試');
	}

	getSocketIO()?.to(game.roomName).emit('game-force-ended', { reason: GAME_ENDED_REASON });
	return json({ message: GAME_ENDED_REASON });
};
