import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { verifyHostWithStatus } from '$lib/server/api-helpers';
import {
	enqueuePresenceTransition,
	getSocketIO,
	removePlayerSocketsFromRoom
} from '$lib/server/socket';
import { getGameState } from '$lib/server/game';
import { kickRoomPlayer } from '$lib/server/game-room-kick';

/** 資料庫已提交後才通知；失敗時由大廳輪詢重新同步，不影響踢人結果。 */
async function notifyKick(
	game: { id: string; roomName: string },
	kickedPlayer: { userId: number; nickname: string },
	{ terminated, blocked }: { terminated: boolean; blocked: boolean }
) {
	const io = getSocketIO();
	if (!io) return;

	try {
		// 先通知被踢玩家（使用個人頻道），再讓其離開房間並清除所有連線追蹤
		io.to(`user-${kickedPlayer.userId}`).emit('player-kicked', { ...kickedPlayer, blocked });
		await removePlayerSocketsFromRoom(game.roomName, kickedPlayer.userId);

		if (terminated) {
			io.to(game.roomName).emit('game-force-ended', {
				reason: '由於人數不足，遊戲已強制結束',
				kickedPlayer
			});
			return;
		}

		const gameState = await getGameState(game.id);
		io.to(game.roomName).emit('room-update', {
			game: gameState.game,
			players: gameState.players
		});
		io.to(game.roomName).emit('player-kicked', kickedPlayer);
	} catch (error) {
		console.error('廣播踢出玩家更新失敗:', error);
	}
}

const isId = (value: unknown): value is number =>
	typeof value === 'number' && Number.isInteger(value) && value > 0;

export const POST: RequestHandler = async ({ request, params }) => {
	const verifyResult = await verifyHostWithStatus(request, params.name!, ['waiting', 'selecting']);
	if ('error' in verifyResult) {
		return verifyResult.error;
	}

	const { user, game } = verifyResult;

	// 安全地解析 JSON，處理可能的錯誤
	let requestBody: {
		targetUserId?: unknown;
		targetPlayerId?: unknown;
		blockRejoin?: unknown;
	} | null;
	try {
		requestBody = await request.json();
	} catch {
		return json({ message: '無效的 JSON 格式' }, { status: 400 });
	}

	const targetUserId = requestBody?.targetUserId;
	if (!targetUserId) {
		return json({ message: '目標玩家ID是必需的' }, { status: 400 });
	}
	const { targetPlayerId, blockRejoin = false } = requestBody!;
	if (!isId(targetUserId) || (targetPlayerId !== undefined && !isId(targetPlayerId))) {
		return json({ message: '無效的玩家ID' }, { status: 400 });
	}
	if (typeof blockRejoin !== 'boolean') {
		return json({ message: '封鎖設定必須是布林值' }, { status: 400 });
	}

	const result = await enqueuePresenceTransition(game.roomName, targetUserId, () =>
		kickRoomPlayer({
			gameId: game.id,
			requesterId: user.id,
			targetUserId,
			targetPlayerId,
			blockRejoin
		})
	);
	if (!result.ok) {
		return json({ message: result.message }, { status: result.status });
	}

	await notifyKick(
		game,
		{ userId: targetUserId, nickname: result.nickname },
		{ terminated: result.terminated, blocked: blockRejoin }
	);

	return json(
		result.terminated
			? { message: '成功踢出玩家，因人數不足遊戲已結束', targetUserId, gameEnded: true }
			: { message: '成功踢出玩家', targetUserId }
	);
};
