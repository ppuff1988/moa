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
	).toEqual(['豬首', '狗首', '猴首', '馬首']);

	await page.getByRole('button', { name: '收起結果' }).click();
	await expect.element(title).not.toBeInTheDocument();

	await page.getByRole('button', { name: '查看投票結果' }).click();
	await expect.element(title).toBeVisible();
});
