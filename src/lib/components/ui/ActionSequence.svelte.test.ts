import { render } from 'vitest-browser-svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { page } from '@vitest/browser/context';
import ActionSequence from './ActionSequence.svelte';

describe('ActionSequence round history details', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('renders the recorded player order and complete voting breakdown returned by the API', async () => {
		const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
			new Response(
				JSON.stringify({
					success: true,
					playerInfo: {
						id: 1,
						nickname: '紅',
						role: { name: '許愿', camp: 'good' }
					},
					currentRound: null,
					rounds: [
						{
							roundNumber: 1,
							phase: 'completed',
							startedAt: '2026-08-31T12:00:00.000Z',
							completedAt: '2026-08-31T12:30:00.000Z',
							myOrderIndex: 1,
							totalPlayers: 3,
							playerOrder: [
								{
									playerId: 1,
									nickname: '許愿',
									color: '紅',
									colorCode: '#EF4444',
									position: 1
								},
								{
									playerId: 2,
									nickname: '方震',
									color: '藍',
									colorCode: '#3B82F6',
									position: 2
								},
								{
									playerId: 3,
									nickname: '藥不然',
									color: '紫',
									colorCode: '#A855F7',
									position: 3
								}
							],
							votingResult: {
								firstPlace: { id: 11, animal: '龍', votes: 5, rank: 1 },
								secondPlace: {
									id: 12,
									animal: '蛇',
									votes: 4,
									rank: 2,
									isGenuine: false
								},
								artifacts: [
									{
										id: 11,
										animal: '龍',
										votes: 5,
										rank: 1,
										colorBreakdown: [
											{
												playerId: 4,
												nickname: '老朝奉',
												color: '紅',
												colorCode: '#EF4444',
												chips: 2
											}
										]
									},
									{
										id: 12,
										animal: '蛇',
										votes: 4,
										rank: 2,
										colorBreakdown: []
									},
									{
										id: 13,
										animal: '馬',
										votes: 2,
										rank: null,
										colorBreakdown: []
									},
									{
										id: 14,
										animal: '羊',
										votes: 1,
										rank: null,
										colorBreakdown: []
									}
								]
							},
							actions: [
								{
									id: 1,
									ordering: 1,
									type: 'identify_artifact',
									data: { artifactName: '龍首', result: false }
								}
							],
							isCompleted: true,
							isAttacked: false
						},
						{
							roundNumber: 2,
							phase: 'action',
							myOrderIndex: null,
							totalPlayers: 0,
							playerOrder: [],
							votingResult: null,
							actions: [],
							isCompleted: false,
							isAttacked: true
						}
					]
				}),
				{ status: 200, headers: { 'Content-Type': 'application/json' } }
			)
		);
		vi.stubGlobal('fetch', fetchMock);

		const screen = render(ActionSequence, { roomName: 'room / one', isOpen: true });

		await expect.element(screen.getByRole('heading', { name: '行動歷史' })).toBeVisible();
		// 從最新一輪開始；還沒輪到自己時，不透露這一輪已被攻擊
		const secondRound = screen.getByRole('button', { name: '第 2 輪', exact: true });
		await expect.element(secondRound).toHaveAttribute('aria-pressed', 'true');
		await expect.element(screen.getByText('這一輪還沒輪到你行動。')).toBeVisible();
		await expect.element(screen.getByText('投票結束後才會公布。')).toBeVisible();
		await expect.element(screen.getByText(/被攻擊/)).not.toBeInTheDocument();

		await screen.getByRole('button', { name: '第 1 輪', exact: true }).click();
		const rows = () =>
			Array.from(document.querySelectorAll('dialog li'), (row) =>
				row.textContent!.replace(/\s+/g, ' ').trim()
			);
		await vi.waitFor(() =>
			expect(rows()).toEqual([
				'鑑定 龍 贗品',
				'龍 第一名 真偽未公開 老朝奉 ×2 5 票',
				'老朝奉 ×2',
				'蛇 第二名 贗品 4 票',
				'馬 未入選 2 票',
				'羊 未入選 1 票',
				'1 許愿（你）',
				'2 方震',
				'3 藥不然'
			])
		);
		for (const width of [320, 375, 390, 430]) {
			await page.viewport(width, 844);
			const dialog = document.querySelector('dialog')!;
			expect(dialog.scrollWidth).toBeLessThanOrEqual(dialog.clientWidth);
		}

		expect(fetchMock).toHaveBeenCalledWith('/api/room/room%20%2F%20one/action-history', {
			credentials: 'include'
		});
	});
});
