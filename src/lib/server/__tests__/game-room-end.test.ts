import { describe, expect, it, vi } from 'vitest';

vi.mock('../db', () => ({ db: {} }));

import { getEndPermission } from '../game-room-end';

const HOST = 1;

describe('getEndPermission', () => {
	it('沒有人跑掉時，房主也不能結束', () => {
		expect(getEndPermission(HOST, HOST, [])).toBe('nobody-left');
	});

	it('普通玩家跑掉時只有房主可以結束', () => {
		expect(getEndPermission(HOST, HOST, [3])).toBe('allowed');
		expect(getEndPermission(HOST, 2, [3])).toBe('not-host');
	});

	it('房主跑掉時任何在場玩家都可以結束', () => {
		expect(getEndPermission(HOST, 2, [HOST])).toBe('allowed');
	});

	it('不把正在操作的人算成跑掉的人', () => {
		expect(getEndPermission(HOST, HOST, [HOST])).toBe('nobody-left');
		expect(getEndPermission(HOST, 2, [2])).toBe('nobody-left');
	});
});
