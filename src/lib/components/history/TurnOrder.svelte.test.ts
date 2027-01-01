import { page } from '@vitest/browser/context';
import { expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';

import TurnOrder from './TurnOrder.svelte';

it.each([6, 7, 8])('%i 人的行動順序由上往下排滿左欄，再接右欄', async (count) => {
	await page.viewport(375, 844);
	const players = Array.from({ length: count }, (_, index) => ({
		playerId: index + 1,
		nickname: index === 1 ? '名字很長很長很長很長的玩家' : `玩家${index + 1}`,
		color: '紅',
		colorCode: '#ef4444',
		position: index + 1
	}));
	const screen = render(TurnOrder, { players, selfId: 2, label: '行動順序' });
	await expect.element(screen.getByRole('list', { name: '行動順序' })).toBeVisible();
	const boxes = screen
		.getByRole('listitem')
		.elements()
		.map((item) => item.getBoundingClientRect());
	const rows = Math.ceil(count / 2);
	boxes.forEach((box, index) => {
		if (index % rows) {
			expect(box.left).toBe(boxes[index - 1].left);
			expect(box.top).toBeGreaterThan(boxes[index - 1].top);
		}
	});
	expect(boxes[rows].left).toBeGreaterThan(boxes[0].right);
	expect(boxes[rows].top).toBe(boxes[0].top);
	expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(375);
});
