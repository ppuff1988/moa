import { describe, expect, it } from 'vitest';
import { getRoomPath } from './roomPath';

describe('getRoomPath', () => {
	it.each([
		['waiting', 'lobby'],
		['selecting', 'lobby'],
		['playing', 'game'],
		['finished', 'game'],
		['terminated', 'game']
	] as const)('%s 狀態直接進入 %s', (status, page) => {
		expect(getRoomPath('房 1', status)).toBe(`/room/${encodeURIComponent('房 1')}/${page}`);
	});
});
