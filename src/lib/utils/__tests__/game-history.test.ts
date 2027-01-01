import type { GameHistoryItem } from '$lib/types/game-history';
import { describe, expect, it } from 'vitest';
import { groupByDay, needsYear } from '../game-history';

const game = (gameId: string, finishedAt: Date | null): GameHistoryItem => ({
	gameId,
	roleName: '許愿',
	camp: 'good',
	won: true,
	score: 7,
	playerCount: 6,
	startedAt: null,
	finishedAt: finishedAt?.toISOString() ?? null
});

describe('groupByDay', () => {
	it('依當地日期分組，跨年也分得出昨天，沒有時間的舊資料放在最後', () => {
		const now = new Date(2027, 0, 1, 1, 0);
		const days = groupByDay(
			[
				game('a', new Date(2027, 0, 1, 0, 5)),
				game('b', new Date(2026, 11, 31, 23, 50)),
				game('c', new Date(2026, 11, 31, 9, 0)),
				game('d', new Date(2026, 11, 30, 23, 59)),
				game('e', null)
			],
			now
		);
		expect(days.map(({ label, games }) => [label, games.map(({ gameId }) => gameId)])).toEqual([
			['today', ['a']],
			['yesterday', ['b', 'c']],
			['date', ['d']],
			['date', ['e']]
		]);
		expect(days[3].date).toBeNull();
	});
});

describe('needsYear', () => {
	it('跨年後上個月的日期不必標年份，去年同月才要', () => {
		const now = new Date(2027, 0, 2);
		expect(needsYear(new Date(2026, 11, 31), now)).toBe(false);
		expect(needsYear(new Date(2026, 0, 2), now)).toBe(true);
	});
});
