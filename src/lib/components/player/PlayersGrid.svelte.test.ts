import { page } from '@vitest/browser/context';
import { expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';

import PlayersGrid from './PlayersGrid.svelte';

it.each([375, 1280])('長暱稱不會讓玩家卡超出畫面（%ipx）', async (width) => {
	await page.viewport(width, 844);
	const nicknames = ['房主', '超級無敵長暱稱的古董鑑定大師玩家一二三四五', 'A'.repeat(50), '小明'];
	const { container } = render(PlayersGrid, {
		players: nicknames.map((nickname, index) => ({
			id: index + 1,
			userId: index + 1,
			nickname,
			isHost: index === 0,
			isReady: false,
			isOnline: true
		})),
		currentUserId: 1,
		isHost: true,
		gameStatus: 'waiting',
		roomName: '123456',
		onKickPlayer: vi.fn(),
		onToggleReady: vi.fn()
	});

	const grid = container.querySelector('[data-testid="players-grid"]')!.getBoundingClientRect();
	const cards = [...container.querySelectorAll('.player-card')];
	expect(cards).toHaveLength(4);
	for (const card of cards) {
		expect(card.getBoundingClientRect().right).toBeLessThanOrEqual(grid.right + 1);
	}
	for (const button of container.querySelectorAll('.kick-btn')) {
		const { width: buttonWidth, height } = button.getBoundingClientRect();
		expect(Math.min(buttonWidth, height)).toBeGreaterThanOrEqual(44);
	}
});
