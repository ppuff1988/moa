import type { GameHistoryItem } from '$lib/types/game-history';

export interface HistoryDay {
	key: string;
	/** 舊資料可能沒有結束時間 */
	date: Date | null;
	label: 'today' | 'yesterday' | 'date';
	games: GameHistoryItem[];
}

/** 近一年內的日期不會混淆，省略年份；剛跨年時，上個月的對局也一樣 */
export const needsYear = (date: Date, now = new Date()) =>
	now.getTime() - date.getTime() > 300 * 24 * 60 * 60 * 1000;

const dayKey = (date: Date) => `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;

/** 依玩家所在時區的結束日期分組，維持原本由新到舊的順序 */
export function groupByDay(games: readonly GameHistoryItem[], now = new Date()): HistoryDay[] {
	const today = dayKey(now);
	const yesterday = dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
	const days: HistoryDay[] = [];
	for (const game of games) {
		const date = game.finishedAt ? new Date(game.finishedAt) : null;
		const key = date ? dayKey(date) : 'unknown';
		const last = days.at(-1);
		if (last?.key === key) last.games.push(game);
		else
			days.push({
				key,
				date,
				label: key === today ? 'today' : key === yesterday ? 'yesterday' : 'date',
				games: [game]
			});
	}
	return days;
}
