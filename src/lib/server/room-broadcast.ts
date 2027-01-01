import { getGameState } from './game';
import { getSocketIO } from './socket';

/**
 * 有人加入後更新房內所有人的名單。失敗時由大廳輪詢重新同步，不影響加入結果。
 * 加入通知另由 socket 的 join-room 事件觸發，這裡不重複發送。
 */
export async function broadcastRoomUpdate(game: { id: string; roomName: string }) {
	try {
		const io = getSocketIO();
		if (!io) {
			console.warn('[join-room] Socket.IO 實例不存在，無法即時廣播房間更新');
			return;
		}
		const state = await getGameState(game.id);
		io.to(game.roomName).emit('room-update', { game: state.game, players: state.players });
	} catch (error) {
		console.error('[join-room] 廣播房間更新失敗:', error);
	}
}
