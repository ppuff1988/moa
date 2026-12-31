import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';

import VotingResultPanel from './VotingResultPanel.svelte';

describe('VotingResultPanel', () => {
	it('renders the matching zodiac portrait for every detailed result card', () => {
		const { body } = render(VotingResultPanel, {
			props: {
				roomName: '404263',
				votingResult: {
					round: 2,
					artifacts: [
						{
							id: 1,
							animal: '牛',
							votes: 2,
							rank: 1,
							colorBreakdown: []
						},
						{
							id: 2,
							animal: '兔',
							votes: 1,
							rank: 2,
							colorBreakdown: []
						}
					],
					firstPlace: { id: 1, animal: '牛', votes: 2, rank: 1 },
					secondPlace: { id: 2, animal: '兔', votes: 1, rank: 2, isGenuine: false }
				}
			} as never
		});

		expect(body).toContain('src="/zodiac/zodiac_02.png"');
		expect(body).toContain('alt="牛首雕像"');
		expect(body).toContain('src="/zodiac/zodiac_04.png"');
		expect(body).toContain('alt="兔首雕像"');
	});

	it('renders settlement chips from the exact recorded player color code', () => {
		const { body } = render(VotingResultPanel, {
			props: {
				roomName: '404263',
				votingResult: {
					round: 2,
					artifacts: [
						{
							id: 1,
							animal: '龍',
							votes: 2,
							rank: 1,
							colorBreakdown: [{ color: '紅', colorCode: '#EF4444', chips: 2 }]
						}
					],
					firstPlace: { id: 1, animal: '龍', votes: 2, rank: 1 },
					secondPlace: { id: 2, animal: '蛇', votes: 0, rank: 2, isGenuine: false }
				}
			} as never
		});

		expect(body).toContain('--chip-color: #EF4444');
		expect(body).toContain('/voting-chip.png');
		expect(body).toContain('紅色');
	});

	it('標示前兩名，第一名的真偽不公開', () => {
		const { body } = render(VotingResultPanel, {
			props: {
				roomName: '404263',
				votingResult: {
					round: 2,
					artifacts: [
						{
							id: 1,
							animal: '龍',
							votes: 5,
							rank: 1,
							colorBreakdown: [{ color: '紅', colorCode: '#EF4444', chips: 5 }]
						},
						{
							id: 2,
							animal: '蛇',
							votes: 4,
							rank: 2,
							colorBreakdown: [{ color: '綠', colorCode: '#22C55E', chips: 4 }]
						}
					],
					firstPlace: { id: 1, animal: '龍', votes: 5, rank: 1 },
					secondPlace: { id: 2, animal: '蛇', votes: 4, rank: 2, isGenuine: true }
				}
			} as never
		});

		const text = body.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
		expect(text).toMatch(/龍 第一名 真偽未公開/);
		expect(text).toMatch(/蛇 第二名 真品 /);
	});

	it('沒有線上投票明細時仍列出前兩名', () => {
		const { body } = render(VotingResultPanel, {
			props: {
				roomName: '404263',
				votingResult: {
					round: 2,
					firstPlace: { id: 1, animal: '龍', votes: 5, rank: 1 },
					secondPlace: { id: 2, animal: '蛇', votes: 4, rank: 2, isGenuine: false }
				}
			} as never
		});
		expect(body.match(/class="detailed-result-card/g)).toHaveLength(2);
		expect(body).not.toContain('voting-chip.png');
		expect(body).not.toContain('本輪無籌碼');
	});
});
