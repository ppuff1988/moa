import { expect, test, type APIResponse, type Page } from '@playwright/test';
import { createTestUser, createTestUsersInDatabase } from '../helpers';

interface PlayersResponse {
	players: Array<{ id: number; userId: number }>;
	currentActionPlayer: { id: number };
}

async function json<T>(response: APIResponse): Promise<T> {
	const body = await response.text();
	expect(response.ok(), `${response.url()}: ${body}`).toBe(true);
	return JSON.parse(body) as T;
}

const get = async <T>(page: Page, path: string) => json<T>(await page.request.get(path));
const post = async <T>(page: Page, path: string, data: Record<string, unknown> = {}) =>
	json<T>(await page.request.post(path, { data }));

// 上一輪最後行動者會成為下一輪先手。若換回合時斷線而錯過 round-started，
// 重連後仍須能使用技能，不可停在上一輪的「指派下一位」。
test('換回合時斷線的先手，不重新整理也能在新回合使用技能', async ({ browser }) => {
	const timestamp = Date.now();
	const users = Array.from({ length: 6 }, (_, i) =>
		createTestUser(`reconnect_${i}`, timestamp + i)
	);
	const contexts = await Promise.all(users.map(() => browser.newContext()));

	try {
		const participants = await Promise.all(
			contexts.map(async (context) => ({
				page: await context.newPage(),
				userId: 0,
				playerId: 0,
				roleName: ''
			}))
		);
		const host = participants[0].page;
		await createTestUsersInDatabase(host, users);
		for (const [i, participant] of participants.entries()) {
			const login = await post<{ user: { id: number } }>(participant.page, '/api/auth/login', {
				email: users[i].username,
				password: users[i].password
			});
			participant.userId = login.user.id;
		}

		const password = 'reconnect-room';
		const { roomName } = await post<{ roomName: string }>(host, '/api/room/create', { password });
		const api = `/api/room/${roomName}`;
		for (const { page } of participants.slice(1)) {
			await post(page, '/api/room/join', { roomName, password });
		}
		await post(host, `${api}/start-selection`);
		const { roles } = await get<{ roles: Array<{ id: number; name: string }> }>(
			host,
			'/api/roles?playerCount=6'
		);
		const colors = ['紅', '橙', '黃', '綠', '藍', '紫'];
		for (const [i, participant] of participants.entries()) {
			await post(participant.page, `${api}/lock-role`, { roleId: roles[i].id, color: colors[i] });
			participant.roleName = roles[i].name;
		}
		await post(host, `${api}/start`);

		const state = await get<PlayersResponse>(host, `${api}/players`);
		for (const participant of participants) {
			participant.playerId = state.players.find((p) => p.userId === participant.userId)!.id;
		}

		// 首位行動者隨機，挑一位不是首位、且同時有鑑定與其他技能的玩家排在最後。
		const first = participants.find((p) => p.playerId === state.currentActionPlayer.id)!;
		const last = participants.find(
			(p) => p !== first && ['藥不然', '老朝奉'].includes(p.roleName)
		)!;
		const order = [first, ...participants.filter((p) => p !== first && p !== last), last];
		for (let i = 0; i < order.length - 1; i++) {
			await post(order[i].page, `${api}/next-player`, { nextPlayerId: order[i + 1].playerId });
		}

		const { artifacts } = await get<{ artifacts: Array<{ id: number; animal: string }> }>(
			host,
			`${api}/artifacts`
		);
		await post(last.page, `${api}/identify-artifact`, {
			artifactName: `${artifacts[0].animal}首`
		});
		if (last.roleName === '藥不然') {
			await post(last.page, `${api}/attack-player`, { targetPlayerId: first.playerId });
		} else {
			await post(last.page, `${api}/swap-artifacts`);
		}

		// 封鎖 Socket，重現手機切到背景時收不到 round-started。
		await last.page.route('**/socket.io/**', (route) => route.abort());
		await last.page.goto(`/room/${roomName}/game`);
		await last.page.getByRole('button', { name: '進入討論階段' }).click();
		await expect(
			last.page
				.getByText('討論完畢後，由房主開始投票。')
				.or(last.page.getByRole('button', { name: '開始投票' }))
		).toBeVisible();

		await post(host, `${api}/start-voting`);
		await post(host, `${api}/submit-votes`, {
			votes: { [artifacts[0].id]: 2, [artifacts[1].id]: 1 }
		});
		await post(host, `${api}/start`, { round: 2 });
		await last.page.unroute('**/socket.io/**');

		const card = last.page.locator('.beast-card').first();
		await expect(async () => {
			await card.click({ timeout: 1000 });
			await expect(last.page.getByText(/確定要鑑定.+首 嗎/)).toBeVisible({ timeout: 1000 });
		}).toPass({ timeout: 20_000 });
		await last.page.getByRole('button', { name: '確認', exact: true }).click();

		await expect(last.page.locator('.skill-phase')).toBeVisible();
		await expect(last.page.locator('.skill-status.active')).toBeVisible();
		const role = await get<{ performedActions: Array<{ type: string }> }>(
			last.page,
			`${api}/my-role`
		);
		expect(role.performedActions.map((action) => action.type)).toEqual(['identify_artifact']);
	} finally {
		await Promise.all(contexts.map((context) => context.close()));
	}
});
