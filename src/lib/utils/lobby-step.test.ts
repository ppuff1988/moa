import { describe, expect, it } from 'vitest';
import { lobbyStep, type LobbyState } from './lobby-step';

const base: LobbyState = {
	gameStatus: 'waiting',
	autoAssign: true,
	isHost: true,
	isReady: true,
	playerCount: 8,
	readyCount: 8,
	minPlayers: 6,
	seatingReady: true,
	hasSelection: false
};
const step = (change: Partial<LobbyState> = {}) => lobbyStep({ ...base, ...change });

describe('lobbyStep', () => {
	it('自動分派：還沒準備的人先按準備', () => {
		expect(step({ isReady: false, readyCount: 7 })).toEqual({
			hint: 'pressReady',
			action: 'ready',
			canUndo: null
		});
	});

	it('全員準備後，房主開始遊戲，其他人等待', () => {
		expect(step()).toEqual({ hint: 'canStart', action: 'start', canUndo: 'ready' });
		expect(step({ isHost: false })).toMatchObject({ hint: 'waitHost', action: null });
	});

	it('人數不足、有人未準備或座位未確認時，房主沒有開始按鈕', () => {
		expect(step({ playerCount: 5, readyCount: 5 })).toMatchObject({
			hint: 'needPlayers',
			action: null
		});
		expect(step({ readyCount: 6 })).toMatchObject({ hint: 'waitReady', action: null });
		expect(step({ seatingReady: false })).toMatchObject({ hint: 'confirmSeats', action: 'seats' });
	});

	it('自選角色：房主先開始選角，全員鎖定後才開始遊戲', () => {
		const manual = { autoAssign: false, isReady: false, readyCount: 0 };
		expect(step(manual)).toEqual({ hint: 'canSelect', action: 'select', canUndo: null });
		expect(step({ ...manual, isHost: false }).hint).toBe('waitHostSelect');

		const selecting = { autoAssign: false, gameStatus: 'selecting' };
		expect(step({ ...selecting, isReady: false, readyCount: 0 }).hint).toBe('chooseRole');
		expect(step({ ...selecting, isReady: false, readyCount: 0, hasSelection: true })).toMatchObject(
			{ hint: 'canLock', action: 'lock' }
		);
		expect(step({ ...selecting, readyCount: 3 })).toMatchObject({
			hint: 'waitSelection',
			action: null
		});
		expect(step(selecting)).toMatchObject({ action: 'start', canUndo: 'lock' });
	});
});
