import type { GameStatus } from './game';

export interface RoomInvite {
	roomName: string;
	hostNickname: string;
}

export interface InviteJoinSuccess {
	roomName: string;
	status: GameStatus;
	/** 原本就在房間裡時為 false */
	joined: boolean;
}

export type InviteJoinFailure =
	| { reason: 'invalid' | 'full' | 'started'; message: string }
	/** 還在另一個未結束的房間，要先離開 */
	| { reason: 'otherRoom'; message: string; currentRoom: { roomName: string; status: GameStatus } };
