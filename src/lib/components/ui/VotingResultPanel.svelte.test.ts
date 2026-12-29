import { page } from '@vitest/browser/context';
import { expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';

import VotingResultPanel from './VotingResultPanel.svelte';

const artifact = (id: number, animal: string, votes: number, rank: number | null) => ({
	id,
	animal,
	votes,
	rank,
	colorBreakdown: []
});

it('依名次排列結果，並可收起後再次打開', async () => {
	await page.viewport(375, 844);
	render(VotingResultPanel, {
		roomName: '404263',
		votingResult: {
			round: 1,
			artifacts: [
				artifact(1, '馬', 1, null),
				artifact(2, '猴', 2, null),
				artifact(3, '狗', 5, 2),
				artifact(4, '豬', 8, 1)
			],
			firstPlace: { id: 4, animal: '豬', votes: 8, rank: 1 },
			secondPlace: { id: 3, animal: '狗', votes: 5, rank: 2, isGenuine: true }
		}
	} as never);

	const title = page.getByRole('heading', { name: '投票結果公布' });
	await expect.element(title).toBeVisible();
	expect(
		[...document.querySelectorAll('.detailed-result-card h5')].map((name) => name.textContent)
	).toEqual(['豬', '狗', '猴', '馬']);

	await page.getByRole('button', { name: '收起結果' }).click();
	await expect.element(title).not.toBeInTheDocument();

	await page.getByRole('button', { name: '查看投票結果' }).click();
	await expect.element(title).toBeVisible();
});

it('螢幕較矮且籌碼很多時，房主的主要按鈕仍完整在畫面內', async () => {
	await page.viewport(375, 560);
	const colors = ['紅', '橙', '黃', '綠', '藍', '紫', '黑', '白'];
	const votedByAll = (id: number, animal: string, rank: number | null) => ({
		...artifact(id, animal, 8, rank),
		colorBreakdown: colors.map((color) => ({ color, colorCode: '#d4af37', chips: 1 }))
	});
	render(VotingResultPanel, {
		roomName: '404263',
		isHost: true,
		votingResult: {
			round: 1,
			artifacts: [
				votedByAll(1, '馬', 1),
				votedByAll(2, '猴', 2),
				votedByAll(3, '狗', null),
				votedByAll(4, '豬', null)
			],
			firstPlace: { id: 1, animal: '馬', votes: 8, rank: 1 },
			secondPlace: { id: 2, animal: '猴', votes: 8, rank: 2, isGenuine: false }
		}
	} as never);

	const start = page.getByRole('button', { name: '開始第 2 輪' });
	await expect.element(start).toBeVisible();
	await expect
		.poll(() => start.element().getBoundingClientRect().bottom)
		.toBeLessThanOrEqual(window.innerHeight);
	const content = document.querySelector('.result-content')!;
	expect(content.scrollHeight).toBeGreaterThan(content.clientHeight);
	expect(content.scrollWidth).toBe(content.clientWidth);
});
