import { describe, expect, it } from 'vitest';
import { getArchivedRoomName, getDisplayRoomName, getRoomPath } from './roomPath';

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

describe('封存名稱', () => {
	const id = 'a1b2c3d4-0000-4000-8000-000000000000';

	it('加上代碼讓出原房號，畫面仍顯示原房號', () => {
		expect(getArchivedRoomName('123456', id)).toBe('123456~a1b2c3d4');
		expect(getDisplayRoomName('123456~a1b2c3d4')).toBe('123456');
		expect(getDisplayRoomName('123456')).toBe('123456');
	});

	it('重複封存不會越接越長', () => {
		expect(getArchivedRoomName('123456~ffffffff', id)).toBe('123456~a1b2c3d4');
	});
});
