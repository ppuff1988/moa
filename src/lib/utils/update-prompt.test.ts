import { describe, expect, it } from 'vitest';
import { shouldShowUpdatePrompt } from './update-prompt';

const HOUR = 60 * 60 * 1000;
const now = 100 * HOUR;

describe('shouldShowUpdatePrompt', () => {
	it('房間外沒有延後時顯示', () => {
		expect(shouldShowUpdatePrompt('/', null, now)).toBe(true);
	});

	it('大廳與遊戲中都不顯示', () => {
		expect(shouldShowUpdatePrompt('/room/123456/lobby', null, now)).toBe(false);
		expect(shouldShowUpdatePrompt('/room/123456/game', null, now)).toBe(false);
	});

	it('選擇稍後，一天後才再次顯示', () => {
		expect(shouldShowUpdatePrompt('/', now - 23 * HOUR, now)).toBe(false);
		expect(shouldShowUpdatePrompt('/', now - 24 * HOUR, now)).toBe(true);
	});
});
