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

const attackProps = () => ({
	players: ['Host', '陳大文先生', '第八位玩家'].map((nickname, index) => ({
		id: index + 1,
		userId: index + 1,
		nickname,
		isHost: index === 0,
		isReady: true,
		isOnline: true
	})),
	currentUser: { nickname: 'Host' },
	skillActions: { ...none, attack: 1 },
	usedSkills: none,
	remainingSkills: { ...none, attack: 1 },
	identifiedPlayers: [],
	selectedBeastHead: null,
	attackablePlayers: ['陳大文先生', '第八位玩家'].map((nickname, index) => ({
		id: index + 2,
		userId: index + 2,
		nickname,
		isHost: false,
		isReady: true,
		isOnline: true
	})),
	onCheckPlayer: vi.fn(),
	onBlockArtifact: vi.fn(),
	onAttackPlayer: vi.fn(),
	onSwapArtifact: vi.fn(),
	onFinish: vi.fn()
});

it('選取玩家後要再按確認才送出，且可以改選', async () => {
	await page.viewport(375, 844);
	const props = attackProps();
	const { container } = render(SkillPhase, props);

	await expect.element(page.getByRole('button', { name: '請先選擇玩家' })).toBeDisabled();
	await page.getByRole('button', { name: '陳大文先生' }).click();
	await page.getByRole('button', { name: '第八位玩家' }).click();
	expect(props.onAttackPlayer).not.toHaveBeenCalled();
	expect(container.querySelectorAll('[aria-pressed="true"]')).toHaveLength(1);

	await page.getByRole('button', { name: '確認偷襲' }).click();
	expect(props.onAttackPlayer).toHaveBeenCalledExactlyOnceWith(3);

	for (const name of container.querySelectorAll<HTMLElement>('.player-name')) {
		expect(name.scrollWidth).toBeLessThanOrEqual(name.clientWidth);
		expect(getComputedStyle(name).textOverflow).not.toBe('ellipsis');
	}
});

it('被攻擊時只換說明文字，操作方式不變', async () => {
	const { container } = render(SkillPhase, { ...attackProps(), isAttacked: true });

	expect(container.querySelector('.skill-desc')?.textContent).toContain('本回合技能會失敗');
	await expect.element(page.getByRole('button', { name: '陳大文先生' })).toBeEnabled();
});
