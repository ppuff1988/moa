import { describe, expect, it } from 'vitest';
import { scoreIdentifications, scoreRounds } from './final-result';

describe('完賽計分說明', () => {
	it('每輪只計入選的兩件，一件真品 1 分，依名次排列', () => {
		const item = (round: number, voteRank: number | null, isGenuine: boolean, animal: string) => ({
			round,
			voteRank,
			isGenuine,
			animal
		});
		const rounds = scoreRounds([
			item(1, 2, true, '狗'),
			item(1, 1, true, '猴'),
			item(1, null, true, '鼠'),
			item(2, 1, false, '牛')
		]);
		expect(rounds.map(({ points }) => points)).toEqual([2, 0, 0]);
		expect(rounds[0].selected.map(({ animal }) => animal)).toEqual(['猴', '狗']);
	});
	it.each([
		[true, true, true, [1, 0, 0]],
		[false, false, false, [0, 2, 1]]
	])('找出老朝奉 %s、許愿 %s、方震 %s 的得分', (laoChaoFeng, xuYuan, fangZhen, points) => {
		expect(
			scoreIdentifications({
				laoChaoFeng: { success: laoChaoFeng },
				xuYuan: { success: xuYuan },
				fangZhen: { success: fangZhen }
			}).map((entry) => entry.points)
		).toEqual(points);
	});
	it('六件全真沒有鑑人階段', () => expect(scoreIdentifications(null)).toEqual([]));
});
