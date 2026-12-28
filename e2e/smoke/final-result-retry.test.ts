import { expect, test } from '@playwright/test';
import { createTestUser, createTestUsersInDatabase } from '../helpers';

// 完賽事件未送達時，只能由輪詢得知結束；第一次讀取明細失敗也須自行恢復。
test('只有輪詢收到完賽狀態且首次讀取失敗，仍會顯示結算且只通知一次', async ({ page }) => {
	const user = createTestUser('final_retry', Date.now());
	await createTestUsersInDatabase(page, [user]);
	const login = await page.request.post('/api/auth/login', {
		data: { email: user.username, password: user.password }
	});
	expect(login.ok()).toBe(true);
	const { user: account } = await login.json();
	const { roomName } = await (
		await page.request.post('/api/room/create', { data: { password: 'final-retry' } })
	).json();

	let phase = 'result';
	let resultReads = 0;
	const player = {
		id: 1,
		userId: account.id,
		nickname: account.nickname,
		roleName: '許愿',
		camp: 'good',
		isHost: true,
		isReady: true,
		isOnline: true,
		roomPresence: 'active'
	};
	const api = `**/api/room/${roomName}`;
	await page.route(api, (route) =>
		route.fulfill({ json: { game: { status: 'playing', onlineVotingEnabled: false } } })
	);
	await page.route(`${api}/round-status`, (route) =>
		route.fulfill({ json: { success: true, phase, round: 3, isHost: true, votingResult: null } })
	);
	await page.route(`${api}/players`, (route) =>
		route.fulfill({
			json: { players: [player], actionedPlayers: [], currentRound: { round: 3, phase } }
		})
	);
	await page.route(`${api}/final-result`, (route) => {
		resultReads++;
		if (resultReads === 1) return route.fulfill({ status: 500, json: { message: '暫時失敗' } });
		return route.fulfill({
			json: {
				success: true,
				status: 'finished',
				winner: '許愿陣營',
				xuYuanScore: 6,
				allArtifacts: [],
				players: [player],
				needIdentification: false,
				identificationResults: null
			}
		});
	});

	await page.goto(`/room/${roomName}/game`);
	await expect(page.locator('.game-container')).toBeVisible();
	phase = 'finished';

	await expect(page.locator('.loading-result')).toBeVisible();
	await expect(page.locator('.loading-result')).toBeHidden({ timeout: 10_000 });
	await expect(page.getByText('遊戲已結束！許愿陣營獲勝！')).toHaveCount(1);
	expect(resultReads).toBe(2);

	// 後續輪詢不再重讀明細。
	await page.waitForTimeout(4_000);
	expect(resultReads).toBe(2);
});
