import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { verifyPlayerInRoomWithStatus } from '$lib/server/api-helpers';
import { COLOR_MAP, VALID_COLORS } from '$lib/server/constants';
import { db } from '$lib/server/db';
import { gamePlayers, games, roles } from '$lib/server/db/schema';
import { eq } from 'drizzle-orm';
import { getSocketIO } from '$lib/server/socket';
import { getGameState } from '$lib/server/game';

/** 顏色唯一約束衝突：未準備的玩家仍可能占用顏色，應用層檢查未必攔得到。 */
function isColorConflict(error: unknown): boolean {
	const { cause } = error as { cause?: { code?: string; constraint_name?: string } };
	return cause?.code === '23505' && cause.constraint_name === 'game_players_game_id_color_key';
}

export const POST: RequestHandler = async (event) => {
	// 驗證用戶、房間和玩家信息，並確保遊戲在選角階段
	const verifyResult = await verifyPlayerInRoomWithStatus(
		event.request,
		event.params.name!,
		'selecting'
	);
	if ('error' in verifyResult) {
		return verifyResult.error;
	}

	const { game, player } = verifyResult;

	// 如果玩家已經鎖定，不能再次鎖定
	if (player.isReady) {
		return json({ message: '已經鎖定，請先取消鎖定' }, { status: 400 });
	}

	const body = await event.request.json();
	const { roleId, color } = body;

	// 驗證必須提供角色和顏色
	if (!roleId || !color) {
		return json({ message: '請選擇角色和顏色' }, { status: 400 });
	}

	// 驗證角色ID
	if (typeof roleId !== 'number' || roleId < 1) {
		return json({ message: '無效的角色ID' }, { status: 400 });
	}

	// 驗證角色是否存在於資料庫中
	const [roleExists] = await db.select().from(roles).where(eq(roles.id, roleId)).limit(1);

	if (!roleExists) {
		return json({ message: '無效的角色ID' }, { status: 400 });
	}

	// 驗證顏色
	if (!VALID_COLORS.includes(color)) {
		return json({ message: '無效的顏色' }, { status: 400 });
	}

	// 獲取顏色代碼
	const colorCode = COLOR_MAP[color];

	const colorConflict = () =>
		json(
			{
				message: '此顏色已被其他玩家鎖定，請重新選擇',
				conflict: 'color',
				color
			},
			{ status: 409 }
		);

	let failure: Response | null;
	try {
		failure = await db.transaction(async (tx) => {
			// 與踢人、離房及開局互斥，避免依舊名單或舊階段寫入選擇。
			const [lockedGame] = await tx
				.select({ status: games.status })
				.from(games)
				.where(eq(games.id, game.id))
				.for('update');
			if (lockedGame?.status !== 'selecting') {
				return json({ message: '必須在選角階段才能執行此操作' }, { status: 400 });
			}

			const players = await tx.select().from(gamePlayers).where(eq(gamePlayers.gameId, game.id));
			const current = players.find((p) => p.id === player.id);
			if (!current) {
				return json({ message: '您不在此房間中' }, { status: 403 });
			}
			if (current.isReady) {
				return json({ message: '已經鎖定，請先取消鎖定' }, { status: 400 });
			}

			// 6人局：不能選擇姬云浮和鄭國渠
			if (players.length === 6 && ['姬云浮', '鄭國渠'].includes(roleExists.name)) {
				return json({ message: `6人局不能選擇${roleExists.name}` }, { status: 400 });
			}
			// 7人局：不能選擇姬云浮
			if (players.length === 7 && roleExists.name === '姬云浮') {
				return json({ message: '7人局不能選擇姬云浮' }, { status: 400 });
			}

			// 檢查顏色是否與其他已鎖定的玩家重複
			if (players.some((p) => p.isReady && p.color === color)) return colorConflict();

			// 鎖定玩家的選擇
			await tx
				.update(gamePlayers)
				.set({ roleId, color, colorCode, isReady: true, lastActiveAt: new Date() })
				.where(eq(gamePlayers.id, player.id));
			return null;
		});
	} catch (error) {
		if (!isColorConflict(error)) throw error;
		failure = colorConflict();
	}
	if (failure) return failure;

	// 獲取更新後的遊戲狀態
	const gameState = await getGameState(game.id);

	// 透過 Socket.IO 廣播給房間內的所有玩家
	const io = getSocketIO();
	if (io) {
		// 發送玩家鎖定事件
		io.to(game.roomName).emit('player-locked', {
			playerId: player.id,
			userId: player.userId,
			color,
			colorCode,
			isReady: true
		});

		// 發送房間更新事件（包含完整遊戲狀態）
		io.to(game.roomName).emit('room-update', {
			game: gameState.game,
			players: gameState.players
		});
	} else {
		console.error('[lock-role] Socket.IO 未初始化');
	}

	return json(
		{
			message: '鎖定成功',
			color,
			colorCode,
			isReady: true
		},
		{ status: 200 }
	);
};
