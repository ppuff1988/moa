import { page, userEvent } from '@vitest/browser/context';
import { render } from 'vitest-browser-svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../../app.css';
import type { GameHistoryItem, GameReview, ReviewRound } from '$lib/types/game-history';

import UserStatsModal from './UserStatsModal.svelte';

const STATS = {
	totalGames: 8,
	totalWins: 5,
	winRate: 63,
	xuYuanWins: 3,
	laoChaoFengWins: 2,
	roleStats: [
		{ name: '許愿', count: 3 },
		{ name: '老朝奉', count: 2 }
	]
};
const ROLES = ['許愿', '老朝奉', '方震', '黃煙煙', '木戶加奈', '藥不然', '姬云浮', '鄭國渠'];
const ANIMALS = ['鼠', '牛', '虎', '兔'];

const game = (index: number): GameHistoryItem => ({
	gameId: `game-${index}`,
	roleName: index === 0 ? '許愿' : '老朝奉',
	camp: index === 0 ? 'good' : 'bad',
	won: index === 0,
	score: 7,
	playerCount: 8,
	startedAt: new Date(2020, 0, 20 - index, 21, 5).toISOString(),
	finishedAt: new Date(2020, 0, 20 - index, 21, 43).toISOString()
});

const nickname = (index: number) =>
	index === 3 ? '名字特別長的古董收藏家玩家' : `玩家${index + 1}`;

function round(roundNumber: number): ReviewRound {
	return {
		roundNumber,
		myOrderIndex: 1,
		playerOrder: [],
		votingResult: null,
		isAttacked: false,
		actions: [
			{
				id: roundNumber,
				type: 'identify_artifact',
				data: { type: 'identify_artifact', artifactName: '鼠首', result: true }
			}
		],
		players: ROLES.map((_, index) => ({
			playerId: index + 1,
			nickname: nickname(index),
			color: '紅',
			colorCode: '#EF4444',
			seatPosition: index + 1,
			actionPosition: index + 1,
			speakingPosition: index + 1
		})),
		artifacts: ANIMALS.map((animal, index) => ({ id: index + 1, animal })),
		notes:
			roundNumber === 1
				? [
						{
							subjectPlayerId: 2,
							artifactClaims: { 1: 'fake', 2: 'genuine' },
							claimedAttacked: false,
							claimedUnable: false,
							alignment: 'bad',
							roleGuess: '老朝奉',
							memo: '第一輪就說鼠是贗品',
							version: 1
						},
						{
							subjectPlayerId: 4,
							artifactClaims: {},
							claimedAttacked: true,
							claimedUnable: false,
							alignment: 'good',
							roleGuess: null,
							memo: '',
							version: 1
						}
					]
				: []
	};
}

const REVIEW: GameReview = {
	selfId: 1,
	winner: '許愿陣營',
	xuYuanScore: 7,
	allArtifacts: ANIMALS.slice(0, 2).map((animal, index) => ({
		id: index + 1,
		round: 1,
		voteRank: index + 1,
		isGenuine: index === 0,
		animal
	})),
	players: ROLES.map((roleName, index) => ({
		id: index + 1,
		nickname: nickname(index),
		roleName,
		camp: ['老朝奉', '藥不然', '鄭國渠'].includes(roleName) ? 'bad' : 'good',
		colorCode: '#EF4444'
	})),
	identificationResults: null,
	rounds: [round(1), round(2), round(3)]
};

function serve(overrides: Record<string, () => Response | Promise<Response>> = {}) {
	const routes: Record<string, () => Response | Promise<Response>> = {
		'/api/user/stats': () => Response.json(STATS),
		'/api/user/games': () =>
			Response.json({
				games: Array.from({ length: 10 }, (_, index) => game(index)),
				nextBefore: 'game-9'
			}),
		'/api/user/games?before=game-9': () =>
			Response.json({ games: [game(10), game(11)], nextBefore: null }),
		'/api/user/games/game-0': () => Response.json(REVIEW),
		...overrides
	};
	const fetchMock = vi.fn(async (url: string) => routes[url]());
	vi.stubGlobal('fetch', fetchMock);
	return fetchMock;
}

const gameButtons = () => document.querySelectorAll('.game');

describe('歷史戰績', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
		document.body.style.overflow = '';
	});

	it('先顯示勝率、兩個陣營與角色的總覽', async () => {
		const fetchMock = serve();
		const screen = render(UserStatsModal, { isOpen: true, onClose: vi.fn() });

		await expect.element(screen.getByRole('dialog', { name: '歷史戰績' })).toBeVisible();
		await expect.element(screen.getByLabelText('整體勝率 63%')).toBeVisible();
		await expect.element(screen.getByText('8 場')).toBeVisible();
		await expect.element(screen.getByText('5 勝')).toBeVisible();
		await expect.element(screen.getByRole('heading', { name: '許愿陣營' })).toBeVisible();
		await expect.element(screen.getByRole('heading', { name: '老朝奉陣營' })).toBeVisible();
		expect(fetchMock).toHaveBeenCalledWith('/api/user/stats', { credentials: 'include' });
	});

	it('對局紀錄依日期分組，可以接著看更早的對局', async () => {
		serve();
		const screen = render(UserStatsModal, { isOpen: true, onClose: vi.fn() });
		await screen.getByRole('button', { name: '對局紀錄' }).click();

		await expect.element(screen.getByText('2020 年 1 月 20 日')).toBeVisible();
		await expect
			.element(screen.getByRole('button', { name: /勝利.*許愿.*7 分.*8 人.*21:43/ }))
			.toBeVisible();
		expect(gameButtons()).toHaveLength(10);

		await screen.getByRole('button', { name: '看更早的對局' }).click();
		await expect.poll(() => gameButtons().length).toBe(12);
		await expect
			.element(screen.getByRole('button', { name: '看更早的對局' }))
			.not.toBeInTheDocument();
	});

	it('點開一場可看結果與自己的紀錄，返回後列表與焦點不變', async () => {
		const fetchMock = serve();
		const onClose = vi.fn();
		const screen = render(UserStatsModal, { isOpen: true, onClose });
		await screen.getByRole('button', { name: '對局紀錄' }).click();
		const first = screen.getByRole('button', { name: /勝利.*許愿/ });
		await first.click();

		await expect
			.element(screen.getByRole('dialog', { name: '2020 年 1 月 20 日的對局' }))
			.toBeVisible();
		await expect.element(screen.getByText('21:05～21:43 · 8 人')).toBeVisible();
		await expect.element(screen.getByRole('button', { name: '結果', exact: true })).toBeVisible();

		await screen.getByRole('button', { name: '我的紀錄' }).click();
		await expect.element(screen.getByText('這一頁只有你看得到，不能修改')).toBeVisible();
		// 真實角色與當時的判斷並列；自己那列沒有寫說法時不列出
		await expect
			.element(screen.getByRole('row', { name: /玩家2.*老朝奉.*贗品.*真品.*老朝奉/ }))
			.toBeVisible();
		await expect
			.element(screen.getByRole('row', { name: /古董收藏家.*被攻擊.*好人/ }))
			.toBeVisible();
		expect(document.querySelectorAll('tbody tr')).toHaveLength(7);
		// 「被攻擊」代表整輪，不指向任何一個獸首
		expect(document.querySelector('td[colspan="4"]')?.textContent).toContain('被攻擊');
		await expect.element(screen.getByText('第一輪就說鼠是贗品')).toBeVisible();

		await screen.getByRole('button', { name: '第 2 輪' }).click();
		await expect.element(screen.getByText('這一輪沒有寫筆記。')).toBeVisible();

		// Escape 先回到列表，再按一次才關閉
		await userEvent.keyboard('{Escape}');
		await expect.element(first).toHaveFocus();
		expect(onClose).not.toHaveBeenCalled();
		expect(fetchMock.mock.calls.filter(([url]) => url === '/api/user/games')).toHaveLength(1);
		await userEvent.keyboard('{Escape}');
		expect(onClose).toHaveBeenCalledOnce();
	});

	it('載入失敗時可以重試，沒有對局時說明原因', async () => {
		let attempts = 0;
		serve({
			'/api/user/games': () =>
				attempts++ === 0
					? new Response(null, { status: 500 })
					: Response.json({ games: [], nextBefore: null })
		});
		const screen = render(UserStatsModal, { isOpen: true, onClose: vi.fn() });
		await screen.getByRole('button', { name: '對局紀錄' }).click();
		await expect.element(screen.getByRole('alert')).toHaveTextContent('無法載入對局紀錄');
		await screen.getByRole('button', { name: '重新載入' }).click();
		await expect.element(screen.getByRole('alert')).not.toBeInTheDocument();
		expect(gameButtons()).toHaveLength(0);
	});

	it.each([320, 375, 390, 430])('手機寬度 %ipx 時沒有水平溢出', async (width) => {
		await page.viewport(width, 740);
		serve();
		const screen = render(UserStatsModal, { isOpen: true, onClose: vi.fn() });
		const overflow = () => {
			const content = document.querySelector('.modal-content')!;
			return content.scrollWidth - content.clientWidth;
		};
		await screen.getByRole('button', { name: '對局紀錄' }).click();
		await screen.getByRole('button', { name: /勝利.*許愿/ }).click();
		await expect.element(screen.getByRole('button', { name: '結果', exact: true })).toBeVisible();
		expect(overflow()).toBeLessThanOrEqual(0);
		await screen.getByRole('button', { name: '我的紀錄' }).click();
		await expect.element(screen.getByRole('table')).toBeVisible();
		expect(overflow()).toBeLessThanOrEqual(0);
	});
});
