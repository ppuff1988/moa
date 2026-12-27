import type { GameStatus } from '$lib/types/game';

/** 等待與選角都在大廳進行，其餘狀態使用遊戲頁。 */
export function isLobbyStatus(status: GameStatus): boolean {
	return status === 'waiting' || status === 'selecting';
}

export function getRoomPath(roomName: string, status: GameStatus): string {
	return `/room/${encodeURIComponent(roomName)}/${isLobbyStatus(status) ? 'lobby' : 'game'}`;
}
