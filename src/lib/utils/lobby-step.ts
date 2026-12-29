export interface LobbyState {
	gameStatus: string;
	/** 自動分派：先各自按準備，再由房主開始；否則由房主開始選角 */
	autoAssign: boolean;
	isHost: boolean;
	isReady: boolean;
	playerCount: number;
	readyCount: number;
	minPlayers: number;
	/** 現場座位模式需要房主先確認座位 */
	seatingReady: boolean;
	/** 選角階段：角色與顏色都選了 */
	hasSelection: boolean;
}

export type LobbyHint =
	| 'needPlayers'
	| 'pressReady'
	| 'waitReady'
	| 'confirmSeats'
	| 'canStart'
	| 'canSelect'
	| 'waitHost'
	| 'waitHostSelect'
	| 'chooseRole'
	| 'canLock'
	| 'waitSelection';

export interface LobbyStep {
	hint: LobbyHint;
	/** 這位玩家現在該按的按鈕；沒有就是等待 */
	action: 'ready' | 'start' | 'select' | 'lock' | 'seats' | null;
	/** 可收回自己的準備（自動分派）或鎖定（選角） */
	canUndo: 'ready' | 'lock' | null;
}

/** 依房間狀態決定「這位玩家現在該做什麼」，一次只給一個主要動作 */
export function lobbyStep(state: LobbyState): LobbyStep {
	const { autoAssign, isHost, isReady, playerCount, readyCount, minPlayers, seatingReady } = state;
	const selecting = state.gameStatus === 'selecting';
	const canUndo = !isReady ? null : selecting ? 'lock' : autoAssign ? 'ready' : null;
	const step = (hint: LobbyHint, action: LobbyStep['action'] = null): LobbyStep => ({
		hint,
		action,
		canUndo
	});

	if (selecting && !isReady) {
		return state.hasSelection ? step('canLock', 'lock') : step('chooseRole');
	}
	if (!selecting && autoAssign && !isReady) return step('pressReady', 'ready');
	if (!selecting && playerCount < minPlayers) return step('needPlayers');
	if ((selecting || autoAssign) && readyCount < playerCount) {
		return step(selecting ? 'waitSelection' : 'waitReady');
	}
	if (!isHost) return step(selecting || autoAssign ? 'waitHost' : 'waitHostSelect');
	if (!seatingReady) return step('confirmSeats', 'seats');
	return selecting || autoAssign ? step('canStart', 'start') : step('canSelect', 'select');
}
