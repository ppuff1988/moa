import type { GameStatus } from '$lib/types/game';

/** 等待與選角都在大廳進行，其餘狀態使用遊戲頁。 */
export function isLobbyStatus(status: GameStatus): boolean {
	return status === 'waiting' || status === 'selecting';
}

export function getRoomPath(roomName: string, status: GameStatus): string {
	return `/room/${encodeURIComponent(roomName)}/${isLobbyStatus(status) ? 'lobby' : 'game'}`;
}

/** 再玩一局後，上一局改用「房號~代碼」，把原房號讓給新的一局。 */
const ARCHIVE_SUFFIX = /~[0-9a-f]{8}$/;

export function getArchivedRoomName(roomName: string, gameId: string): string {
	return `${getDisplayRoomName(roomName)}~${gameId.slice(0, 8)}`;
}

/** 畫面上一律只顯示原本的房號 */
export function getDisplayRoomName(roomName: string): string {
	return roomName.replace(ARCHIVE_SUFFIX, '');
}
