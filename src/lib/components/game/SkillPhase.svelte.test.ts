import { page } from '@vitest/browser/context';
import { expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';

import SkillPhase from './SkillPhase.svelte';

const none = { checkArtifact: 0, checkPeople: 0, block: 0, attack: 0, swap: 0 };

it('手機上鑑定玩家的結果同時顯示完整名字與陣營', async () => {
	await page.viewport(375, 844);
	const { container } = render(SkillPhase, {
		players: ['Host', 'Christopher', '小美'].map((nickname, index) => ({
			id: index + 1,
			userId: index + 1,
			nickname,
			isHost: index === 0,
			isReady: true,
			isOnline: true
		})),
		currentUser: { nickname: 'Host' },
		skillActions: { ...none, checkPeople: 2 },
		usedSkills: { ...none, checkPeople: 1 },
		remainingSkills: { ...none, checkPeople: 1 },
		identifiedPlayers: [{ playerId: 2, nickname: 'Christopher', camp: 'good' }],
		selectedBeastHead: null,
		attackablePlayers: [],
		onCheckPlayer: vi.fn(),
		onBlockArtifact: vi.fn(),
		onAttackPlayer: vi.fn(),
		onSwapArtifact: vi.fn(),
		onFinish: vi.fn()
	});

	const result = container.querySelector<HTMLElement>('.player-btn-inline.identified')!;
	const name = result.querySelector<HTMLElement>('.player-name')!;
	const camp = result.querySelector<HTMLElement>('.camp-tag')!;

	expect(name.textContent).toBe('Christopher');
	expect(name.scrollWidth).toBeLessThanOrEqual(name.clientWidth);
	expect(camp.textContent).toContain('好人');
	expect(camp.getBoundingClientRect().right).toBeLessThanOrEqual(
		result.getBoundingClientRect().right
	);
});
