import { verifyAuthToken } from '$lib/server/api-helpers';
import { getGameState } from '$lib/server/game';
import { enterRematch, getRematchState, RematchError } from '$lib/server/game-rematch';
import { getSocketIO, removePlayerSocketsFromRoom } from '$lib/server/socket';
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

const headers = { 'Cache-Control': 'private, no-store' };

function toErrorResponse(error: unknown): Response {
	if (error instanceof RematchError) {
		return json({ message: error.message }, { status: error.status, headers });
	}
	throw error;
}

/** 完賽後查詢是否已開新局；原房號已換成新局時，也能用來找回上一局 */
export const GET: RequestHandler = async ({ request, params }) => {
	const auth = await verifyAuthToken(request);
	if ('error' in auth) return auth.error;
	try {
		return json(await getRematchState(params.name!, auth.user.id), { headers });
	} catch (error) {
		return toErrorResponse(error);
	}
};

/** 開新局，或免密碼加入已經開好的新局 */
export const POST: RequestHandler = async ({ request, params }) => {
	const auth = await verifyAuthToken(request);
	if ('error' in auth) return auth.error;

	try {
		const io = getSocketIO();
		// 房號即將交給新局，先記下還停在結算畫面的連線
		const watching = io ? await io.in(params.name!).fetchSockets() : [];
		const { game, created, endedRoomName } = await enterRematch(params.name!, auth.user.id);

		if (created) {
			// 上一局的連線要退出原房號，否則會收到新局的事件
			const userIds = new Set(watching.map((socket) => Number(socket.data.userId)));
			await Promise.all(
				[...userIds].map((userId) => removePlayerSocketsFromRoom(game.roomName, userId))
			);
			for (const socket of watching) {
				io?.to(socket.id).emit('rematch-created', { roomName: endedRoomName });
			}
		} else {
			const state = await getGameState(game.id);
			io?.to(game.roomName).emit('room-update', { game: state.game, players: state.players });
		}
		return json({ roomName: game.roomName, created }, { headers });
	} catch (error) {
		return toErrorResponse(error);
	}
};
