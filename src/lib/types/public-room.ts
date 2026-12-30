/** 首頁公開房列表的一列；連結、密碼與封鎖名單不得加入。 */
export interface PublicRoom {
	roomName: string;
	hostNickname: string;
	playerCount: number;
	maxPlayers: number;
	autoAssignRolesAndColors: boolean;
}

/** 房主在本房封鎖的玩家 */
export interface BlockedPlayer {
	userId: number;
	nickname: string;
}
