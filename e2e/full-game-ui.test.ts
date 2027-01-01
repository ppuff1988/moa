import {
	expect,
	test,
	type Browser,
	type BrowserContext,
	type Page,
	type Response,
	type TestInfo
} from '@playwright/test';
import { createTestUser, createTestUsersInDatabase } from './helpers';
import { joinRoomThroughUi } from './smoke/fixtures';

/**
 * 8 個手機畫面同時開著，從登入到結算全部用點的完成一局線上投票。
 *
 * 角色由玩家選擇或系統隨機分派；行動順序與目標依角色決定，因此每個技能的影響都能事先推算；任何一步沒有生效就失敗。
 * 只有核對最後的真偽與分數時直接讀取 API。
 */

const ZODIAC = ['鼠', '牛', '虎', '兔', '龍', '蛇', '馬', '羊', '猴', '雞', '狗', '豬'];
const COLORS = ['紅', '橙', '黃', '綠', '藍', '紫', '黑', '白'];
const ROLES = [
	'許愿',
	'方震',
	'黃煙煙',
	'木戶加奈',
	'姬云浮',
	'老朝奉',
	'藥不然',
	'鄭國渠'
] as const;
type Role = (typeof ROLES)[number];

/** 會影響別人的技能先使用，之後的玩家才會受到影響 */
const ACTION_PRIORITY: Role[] = [
	'老朝奉',
	'鄭國渠',
	'藥不然',
	'方震',
	'許愿',
	'姬云浮',
	'木戶加奈',
	'黃煙煙'
];
/** 老朝奉交換真偽後，會看到相反結果的角色 */
const FOOLED_BY_SWAP: Role[] = ['許愿', '黃煙煙', '木戶加奈'];
/** 每局有一輪天生無法鑑定的角色，哪一輪由伺服器隨機決定 */
const NATURALLY_BLOCKED: Role[] = ['黃煙煙', '木戶加奈'];

interface Player {
	role: Role;
	color: string;
	nickname: string;
	context: BrowserContext;
	page: Page;
	chips: number;
}

interface RoundState {
	round: number;
	/** 已結束行動的玩家；此時被攻擊會遞延到下一輪 */
	acted: Set<Role>;
	swapped: boolean;
	blockedAnimal: string | null;
	/** 由鑑定結果反推的真偽 */
	truth: Map<string, boolean>;
}

interface Scenario {
	/** 公開房：從首頁列表加入，固定由系統隨機分派角色；否則是私人房，由玩家自己選角色 */
	isPublic: boolean;
	/** 每一輪的行動順序；第一輪的先手由系統隨機決定，會移到最前面 */
	priority: (round: number) => Role[];
	victim: (round: number, last: Role) => Role;
	/** 依先手推算因攻擊而無法行動的回合，格式為「回合:角色」 */
	expectedBlocks: (firstRole: Role, victims: Role[]) => string[];
}

const exactText = (text: string) =>
	new RegExp(`^\\s*${text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`);

const playerButton = (page: Page, area: string, nickname: string) =>
	page
		.locator(`${area} button.player-btn-inline`)
		.filter({ has: page.locator('.player-name', { hasText: exactText(nickname) }) });

const beastCard = (page: Page, animal: string) =>
	page
		.locator('.beast-card')
		.filter({ has: page.locator('.beast-name', { hasText: exactText(animal) }) });

/** 執行畫面操作，並等待它觸發的請求 */
async function submit(page: Page, path: string, action: () => Promise<void>): Promise<Response> {
	const [response] = await Promise.all([
		page.waitForResponse(
			(candidate) =>
				new URL(candidate.url()).pathname.endsWith(path) && candidate.request().method() !== 'GET'
		),
		action()
	]);
	return response;
}

async function expectToast(page: Page, text: string) {
	await expect(page.locator('.toast-message', { hasText: text }).first()).toBeVisible();
}

async function playFullGame(browser: Browser, testInfo: TestInfo, scenario: Scenario) {
	test.setTimeout(360_000);

	// 多局同時開始時，避免測試帳號同名
	const timestamp = Date.now() + testInfo.workerIndex * 1_000_000;
	const users = ROLES.map((_, index) => createTestUser(`ui${index}`, timestamp));
	const players: Player[] = [];
	const problems: string[] = [];

	const watch = (page: Page, player: Player) => {
		page.on('pageerror', (error) => problems.push(`${player.role}：${error.message}`));
		page.on('response', (response) => {
			if (response.status() >= 500)
				problems.push(`${player.role}：${response.status()} ${response.url()}`);
		});
	};
	const byRole = (role: Role) => players.find((player) => player.role === role)!;
	const everyone = (check: (player: Player) => Promise<unknown>) => Promise.all(players.map(check));
	/** 標記目前的頁面；重新載入後標記會消失 */
	const markLoaded = (page: Page) =>
		page.evaluate(() => document.documentElement.setAttribute('data-e2e-loaded', 'true'));

	try {
		for (const [index, role] of ROLES.entries()) {
			const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
			const page = await context.newPage();
			const player: Player = {
				role,
				color: COLORS[index],
				nickname: users[index].nickname,
				context,
				page,
				chips: 0
			};
			watch(page, player);
			players.push(player);
		}
		const host = players[0].page;
		await createTestUsersInDatabase(host, users);

		await test.step('登入、建立線上投票房間並加入', async () => {
			await Promise.all(
				players.map(async ({ page }, index) => {
					await page.goto('/auth/login', { waitUntil: 'networkidle' });
					await page.locator('#email').fill(users[index].username);
					await page.locator('#password').fill(users[index].password);
					await page.locator('button[type="submit"]').click();
					await expect(page.getByRole('button', { name: '創建房間' })).toBeVisible();
					// 滑鼠停在按鈕邊緣時，懸停的位移會讓按鈕來回移動；手機沒有滑鼠
					await page.mouse.move(0, 0);
				})
			);

			await expect(async () => {
				await host.getByRole('button', { name: '創建房間' }).click();
				await expect(host.locator('#roomPassword')).toBeVisible({ timeout: 1000 });
			}).toPass();
			const option = host.getByRole('button', {
				name: scenario.isPublic ? '公開房' : '線上投票',
				exact: true
			});
			await option.click();
			await expect(option).toHaveAttribute('aria-pressed', 'true');
			if (scenario.isPublic) {
				await host.getByLabel('Discord 邀請連結').fill('https://discord.gg/FullGame');
			} else {
				await host.locator('#roomPassword').fill('full-game');
			}
			const created = await submit(host, '/api/room/create', () =>
				host.locator('.room-form').getByRole('button', { name: '創建房間' }).click()
			);
			expect(created.status()).toBe(201);
			await expect(host).toHaveURL(/\/room\/[^/]+\/lobby$/);
		});
		const roomName = new URL(host.url()).pathname.split('/')[2];

		await test.step('選擇角色與顏色後開始', async () => {
			for (const { page } of players.slice(1)) {
				if (scenario.isPublic) {
					await page.getByRole('button', { name: `加入房間 ${roomName}` }).click();
					await expect(page).toHaveURL(new RegExp(`/room/${roomName}/lobby$`));
				} else {
					await joinRoomThroughUi(page, roomName, 'full-game');
				}
			}
			await everyone(({ page }) => expect(page.getByTestId('player-item')).toHaveCount(8));
			if (scenario.isPublic) {
				for (const { page } of players) {
					const ready = await submit(page, '/ready', () =>
						page.getByRole('button', { name: '準備好了' }).click()
					);
					expect(ready.status(), await ready.text()).toBe(200);
				}
			} else {
				await host.getByRole('button', { name: '選擇角色' }).click();

				for (const [index, { page, role, color }] of players.entries()) {
					await page.getByRole('button', { name: role, exact: true }).click();
					await page.getByRole('button', { name: `${color}色`, exact: true }).click();
					const locked = await submit(page, '/lock-role', () =>
						page.getByRole('button', { name: '鎖定', exact: true }).click()
					);
					expect(locked.status(), await locked.text()).toBe(200);
					// 其他人的畫面即時看到已鎖定的人數
					await expect(host.locator('.lock-status.locked')).toHaveCount(index + 1);
				}
			}

			await host.getByRole('button', { name: '開始遊戲' }).click();
			await everyone(async (player) => {
				const { page } = player;
				await expect(page).toHaveURL(/\/game$/);
				await expect(page.locator('.game-container')).toBeVisible();
				const ownRole = page.locator('.self-identity .identity-role').first();
				await expect(ownRole).toHaveText(new RegExp(ROLES.join('|')));
				const text = await ownRole.innerText();
				const role = ROLES.find((name) => text.includes(name))!;
				if (!scenario.isPublic) expect(role).toBe(player.role);
				player.role = role;
				await markLoaded(page);
			});
			expect(new Set(players.map(({ role }) => role)).size, '每個角色各由一人扮演').toBe(8);
			testInfo.annotations.push({
				type: '角色（第一位是房主）',
				description: players.map(({ role }) => role).join('、')
			});
		});

		const truthByRound: Array<Map<string, boolean>> = [];
		const topTwoByRound: string[][] = [];
		const naturalBlocks = new Map<Role, number>();
		let swapComparisons = 0;
		const attackedRounds = new Map<Role, number[]>();
		const victims: Role[] = [];
		/** 實際在畫面上確認過、因攻擊而無法行動的回合 */
		const blockedTurns = new Set<string>();

		const attackedIn = (role: Role, round: number) =>
			attackedRounds.get(role)?.includes(round) ?? false;
		/** 姬云浮只要被攻擊過，之後都無法鑑定；其他角色只影響一輪 */
		const cannotAct = (role: Role, round: number) =>
			attackedIn(role, round) || (role === '姬云浮' && attackedRounds.has(role));

		/** 目前輪到誰，以每個人的畫面為準，不重新整理也必須一致 */
		const expectTurn = (player: Player) =>
			everyone(async (viewer) => {
				const { page } = viewer;
				await expect(page.locator('.current-player .player-name')).toHaveText(
					exactText(player.nickname)
				);
				if (viewer === player) return;
				// 等待時畫面內容不多，不應該還能往下捲出一大塊空白
				await expect
					.poll(() => page.evaluate(() => document.documentElement.scrollHeight - innerHeight))
					.toBeLessThanOrEqual(0);
			});

		async function identify(player: Player, animal: string, state: RoundState) {
			const { page, role } = player;
			await beastCard(page, animal).click();
			await expect(page.getByText(`確定要鑑定 ${animal}首 嗎`)).toBeVisible();
			const response = await submit(page, '/identify-artifact', () =>
				page.getByRole('button', { name: '確認', exact: true }).click()
			);

			const attacked = cannotAct(role, state.round);
			const mustFail = attacked || state.blockedAnimal === animal;
			if (mustFail || (NATURALLY_BLOCKED.includes(role) && response.status() === 403)) {
				expect(response.status(), `${role}應無法鑑定${animal}首`).toBe(403);
				if (!mustFail) naturalBlocks.set(role, (naturalBlocks.get(role) ?? 0) + 1);
				await expectToast(page, `${animal}首無法鑑定`);
				if (attacked) blockedTurns.add(`${state.round}:${role}`);
				return;
			}

			expect(response.status(), await response.text()).toBe(200);
			const { result } = (await response.json()) as { result: { isGenuine: boolean } };
			await expectToast(page, `你鑑定了${animal}首，結果：${result.isGenuine ? '真品' : '贗品'}`);

			// 換算回真正的真偽；同一個獸首不論由誰鑑定都必須一致
			const fooled = state.swapped && FOOLED_BY_SWAP.includes(role);
			const genuine = fooled ? !result.isGenuine : result.isGenuine;
			expect(state.truth.get(animal) ?? genuine, `${role}鑑定${animal}首的結果不一致`).toBe(
				genuine
			);
			// 已由不受影響的人確認過真偽，等於驗證了這位玩家確實看到相反的結果
			if (fooled && state.truth.has(animal)) swapComparisons++;
			state.truth.set(animal, genuine);
		}

		async function useSkill(player: Player, state: RoundState, animals: string[], victim: Role) {
			const { page, role } = player;
			if (!['方震', '老朝奉', '藥不然', '鄭國渠'].includes(role)) return;
			const completed = page.locator('.skill-phase .skill-status.completed');
			const attacked = cannotAct(role, state.round);
			/** 被攻擊的人使用技能會失敗，只能手動結束技能階段 */
			const expectBlocked = async (response: Response, message: string) => {
				expect(response.status(), `被攻擊的${role}應無法使用技能`).toBe(403);
				await expectToast(page, message);
				await page.getByRole('button', { name: '完成技能階段' }).click();
			};
			await expect(page.locator('.skill-phase')).toBeVisible();

			if (role === '方震') {
				const [targetRole, camp] = (
					[
						['老朝奉', '老朝奉陣營'],
						['姬云浮', '許愿陣營'],
						['鄭國渠', '老朝奉陣營']
					] as Array<[Role, string]>
				)[truthByRound.length];
				const target = byRole(targetRole);
				// 前幾輪鑑定過的玩家直接顯示陣營，不能重複鑑定
				await expect(page.locator('.skill-phase .player-btn-inline.identified')).toHaveCount(
					truthByRound.length
				);
				await playerButton(page, '.skill-phase', target.nickname).click();
				const response = await submit(page, '/identify-player', () =>
					page.getByRole('button', { name: '確認鑑定' }).click()
				);
				if (attacked) {
					expect(response.status(), '被攻擊的方震應無法鑑定玩家').toBe(403);
					blockedTurns.add(`${state.round}:${role}`);
				} else {
					expect(response.status(), await response.text()).toBe(200);
					await expectToast(page, `你鑑定了 ${target.nickname}，陣營：${camp}`);
				}
			} else if (role === '老朝奉') {
				const response = await submit(page, '/swap-artifacts', () =>
					page.getByRole('button', { name: '執行交換技能' }).click()
				);
				if (attacked) return expectBlocked(response, '你被攻擊了，無法執行交換真偽');
				expect(response.status(), await response.text()).toBe(200);
				state.swapped = true;
			} else if (role === '藥不然') {
				await playerButton(page, '.skill-phase', byRole(victim).nickname).click();
				const response = await submit(page, '/attack-player', () =>
					page.getByRole('button', { name: '確認偷襲' }).click()
				);
				expect(response.status(), await response.text()).toBe(200);
				await expectToast(page, `成功攻擊 ${byRole(victim).nickname}`);
				victims.push(victim);
				// 方震被攻擊時，許愿連帶受影響；兩人各自依是否已行動決定影響哪一輪
				for (const target of victim === '方震' ? (['方震', '許愿'] as const) : [victim]) {
					const round = state.acted.has(target) ? state.round + 1 : state.round;
					attackedRounds.set(target, [...(attackedRounds.get(target) ?? []), round]);
				}
			} else {
				const target = animals[2];
				await beastCard(page, target).click();
				const response = await submit(page, '/block-artifact', () =>
					page.getByRole('button', { name: `確認封鎖${target}首` }).click()
				);
				if (attacked) return expectBlocked(response, '你被攻擊了，無法執行封鎖獸首');
				expect(response.status(), await response.text()).toBe(200);
				state.blockedAnimal = target;
			}
			// 技能用完後畫面會顯示已完成，或已經前往指派階段
			await expect(completed.or(page.locator('.assign-phase')).first()).toBeVisible();
		}

		async function takeTurn(
			player: Player,
			next: Player | undefined,
			state: RoundState,
			animals: string[],
			victim: Role
		) {
			const { page, role } = player;
			await expectTurn(player);

			// 被攻擊時跳出一次提醒，關閉後照常操作，畫面只換說明文字
			const attackedDialog = page.getByRole('dialog', { name: '你被攻擊了' });
			const blockedNotice = page.getByText(/本輪(鑑定|技能)會失敗/).first();
			if (attackedIn(role, state.round)) {
				await expect(attackedDialog).toBeVisible();
				await page.screenshot({
					path: testInfo.outputPath(`round-${state.round}-attacked-${role}.png`)
				});
				await attackedDialog.getByRole('button', { name: '我知道了' }).click();
				await expect(attackedDialog).toBeHidden();
				await expect(blockedNotice).toBeVisible();
			} else {
				await expect(attackedDialog).toBeHidden();
				await expect(blockedNotice).toBeHidden();
			}

			const targets: Record<Role, string[]> = {
				老朝奉: [animals[0]],
				鄭國渠: [animals[1]],
				藥不然: [animals[3]],
				方震: [],
				許愿: [animals[0], animals[2]],
				姬云浮: [animals[0]],
				木戶加奈: [animals[1]],
				黃煙煙: [animals[3]]
			};
			for (const animal of targets[role]) await identify(player, animal, state);
			await useSkill(player, state, animals, victim);

			await expect(page.locator('.assign-phase')).toBeVisible();
			state.acted.add(role);
			if (next) {
				const response = await submit(page, '/next-player', () =>
					playerButton(page, '.assign-phase', next.nickname).click()
				);
				expect(response.status(), await response.text()).toBe(200);
			} else {
				const response = await submit(page, '/start-discussion', () =>
					page.getByRole('button', { name: '進入討論階段' }).click()
				);
				expect(response.status(), await response.text()).toBe(200);
			}
		}

		async function vote(player: Player, votes: Map<string, number>, submitted: number) {
			const { page } = player;
			const panel = page.locator('.online-voting-panel');
			await expect(panel.locator('.wallet-stat strong').first()).toHaveText(String(player.chips));

			let placed = 0;
			for (const [animal, chips] of votes) {
				for (let i = 0; i < chips; i++) {
					await panel.getByRole('button', { name: `增加投給${animal}首的籌碼` }).click();
					placed++;
				}
				await expect(beastCard(page, animal).locator('output')).toContainText(String(chips));
			}
			await panel
				.getByRole('button', {
					name: placed === 0 ? '確認保留全部籌碼' : `確認提交 ${placed} 枚籌碼`
				})
				.click();
			const response = await submit(page, '/online-voting', () =>
				page.getByRole('button', { name: '確認並鎖定' }).click()
			);
			expect(response.status(), await response.text()).toBe(200);
			player.chips -= placed;

			if (submitted < 8) {
				await expect(panel.getByText('你的投票已鎖定')).toBeVisible();
				await everyone(async ({ page: other, context }) => {
					if (other.isClosed() || offline.has(context)) return;
					await expect(other.locator('.submission-progress strong')).toHaveText(`${submitted}/8`);
					await expect(other.locator('.voting-result-panel')).toHaveCount(0);
				});
			}
		}
		const offline = new Set<BrowserContext>();

		let first: Player | undefined;
		let firstRole: Role | undefined;
		const usedAnimals = new Set<string>();
		for (let round = 1; round <= 3; round++) {
			await test.step(`第 ${round} 輪`, async () => {
				await everyone(async ({ page }) => {
					await expect(page.locator('.beast-heads-section .section-title')).toContainText(
						`第 ${round} 輪`
					);
					await expect(page.locator('.current-player .player-name')).toBeVisible();
				});
				const currentName = (await host.locator('.current-player .player-name').innerText()).trim();
				const current = players.find((player) => player.nickname === currentName)!;
				// 上一輪最後行動的人先手
				if (first) expect(current.role).toBe(first.role);
				else {
					firstRole = current.role;
					testInfo.annotations.push({ type: '首位玩家', description: current.role });
				}

				const order = [
					current,
					...scenario
						.priority(round)
						.filter((role) => role !== current.role)
						.map(byRole)
				];
				const last = order[order.length - 1];
				const victim = scenario.victim(round, last.role);

				// 不能鑑定獸首的方震先手時，他的獸首區會收合，因此從等待中的玩家讀取
				const readAnimals = async ({ page }: Player) =>
					(await page.locator('.beast-card .beast-name').allInnerTexts()).map((name) =>
						name.trim()
					);
				// 回合標題比獸首先更新；等到所有等待中的玩家都看到同樣 4 個沒出現過的獸首
				let animals: string[] = [];
				await expect(async () => {
					const seen = await Promise.all(order.slice(1).map(readAnimals));
					animals = seen[0];
					expect(new Set(animals).size).toBe(4);
					expect(animals.filter((animal) => usedAnimals.has(animal))).toEqual([]);
					for (const other of seen) expect(other).toEqual(animals);
				}).toPass({ timeout: 10_000 });
				animals.forEach((animal) => usedAnimals.add(animal));
				const state: RoundState = {
					round,
					acted: new Set(),
					swapped: false,
					blockedAnimal: null,
					truth: new Map()
				};

				for (const [index, player] of order.entries()) {
					await takeTurn(player, order[index + 1], state, animals, victim);
				}
				first = last;
				truthByRound.push(state.truth);
				// 沒有被攻擊時，技能一定要生效
				expect(state.swapped).toBe(!cannotAct('老朝奉', round));
				expect(state.blockedAnimal !== null).toBe(!cannotAct('鄭國渠', round));

				// ---------- 討論與投票 ----------
				await everyone(({ page }) =>
					expect(
						page
							.getByText('討論完畢後，由房主開始投票。')
							.or(page.getByRole('button', { name: '開始投票' }))
							.first()
					).toBeVisible()
				);

				const absent = round === 2 ? players[3] : round === 3 ? players[5] : undefined;
				if (absent && round === 2) {
					// 第二輪：投票開始前斷線，錯過開始投票的通知
					await absent.context.setOffline(true);
					offline.add(absent.context);
				}
				await host.getByRole('button', { name: '開始投票' }).click();
				if (absent && round === 3) {
					// 第三輪：投票時關閉分頁
					await expect(absent.page.locator('.online-voting-panel')).toBeVisible();
					await absent.page.close();
				}

				const fake = [...state.truth].find(([, genuine]) => !genuine)?.[0];
				expect(fake, '應已找出至少一個贗品').toBeDefined();
				const other = animals.find((animal) => animal !== fake)!;
				const totals = new Map(animals.map((animal) => [animal, 0]));
				const plan = players.map((player, index) => {
					player.chips += 2;
					let split: [number, number];
					if (round === 1) {
						split = (
							[
								[2, 0],
								[2, 0],
								[1, 0],
								[0, 1],
								[0, 2],
								[0, 0],
								[1, 1],
								[0, 1]
							] as Array<[number, number]>
						)[index];
					} else if (round === 2) {
						split = [1, index % 2];
					} else {
						// 第三輪必須投出全部剩餘籌碼
						split = index % 2 ? [player.chips - 1, 1] : [player.chips, 0];
					}
					totals.set(fake!, totals.get(fake!)! + split[0]);
					totals.set(other, totals.get(other)! + split[1]);
					return new Map(
						(
							[
								[fake!, split[0]],
								[other, split[1]]
							] as Array<[string, number]>
						).filter(([, chips]) => chips > 0)
					);
				});

				const present = players.filter((player) => player !== absent);
				if (round === 3) {
					// 還有籌碼沒投完時不能提交
					const panel = present[0].page.locator('.online-voting-panel');
					await expect(panel.getByRole('button', { name: '確認保留全部籌碼' })).toBeDisabled();
				}
				let submitted = 0;
				for (const player of present) {
					await vote(player, plan[players.indexOf(player)], ++submitted);
				}
				if (absent) {
					if (round === 2) {
						// 恢復網路後不重新整理，畫面要自己進入投票
						await absent.context.setOffline(false);
						offline.delete(absent.context);
					} else {
						absent.page = await absent.context.newPage();
						watch(absent.page, absent);
						await absent.page.goto(`/room/${roomName}/game`);
						await markLoaded(absent.page);
					}
					await expect(absent.page.locator('.online-voting-panel')).toBeVisible({
						timeout: 20_000
					});
					await vote(absent, plan[players.indexOf(absent)], ++submitted);
				}
				expect(submitted).toBe(8);

				// ---------- 結果：所有人的畫面都即時顯示相同票數 ----------
				const ranking = [...totals].sort(
					([a, votesA], [b, votesB]) => votesB - votesA || ZODIAC.indexOf(a) - ZODIAC.indexOf(b)
				);
				topTwoByRound.push(ranking.slice(0, 2).map(([animal]) => animal));
				await everyone(async ({ page }) => {
					await expect(page.locator('.detailed-result-card')).toHaveCount(4);
					for (const [animal, total] of totals) {
						const card = page
							.locator('.detailed-result-card')
							.filter({ has: page.locator('h5', { hasText: exactText(animal) }) });
						await expect(card.locator('.detailed-vote-total')).toHaveText(
							new RegExp(`^\\s*${total}\\D*$`)
						);
					}
					for (const [index, name] of topTwoByRound[round - 1].entries()) {
						await expect(
							page.locator(`.detailed-result-card.${index === 0 ? 'top-one' : 'top-two'} h5`)
						).toHaveText(exactText(name));
					}
				});
				await host.screenshot({ path: testInfo.outputPath(`round-${round}-result.png`) });

				if (round < 3) await host.locator('button.start-round-btn').click();
			});
		}

		testInfo.annotations.push({ type: '各輪被攻擊的玩家', description: victims.join('、') });
		expect([...blockedTurns].sort()).toEqual(scenario.expectedBlocks(firstRole!, victims).sort());
		expect(swapComparisons, '至少一輪應驗證交換真偽的影響').toBeGreaterThan(0);
		for (const role of NATURALLY_BLOCKED) {
			expect(naturalBlocks.get(role) ?? 0, `${role}最多一輪天生無法鑑定`).toBeLessThanOrEqual(1);
		}
		expect(players.map((player) => player.chips)).toEqual(Array(8).fill(0));

		await test.step('鑑人', async () => {
			await host.locator('button.settlement-btn').click();
			await everyone(({ page }) => expect(page.locator('.identification-phase')).toBeVisible());

			let voted = 0;
			for (const player of players) {
				const { page, role } = player;
				if (role === '鄭國渠') {
					await expect(page.locator('.identification-phase .submit-btn')).toHaveCount(0);
					continue;
				}
				// 好人找老朝奉、藥不然找方震都答對；老朝奉刻意找錯許愿
				const guess: Role = role === '老朝奉' ? '黃煙煙' : role === '藥不然' ? '方震' : '老朝奉';
				await playerButton(page, '.identification-phase', byRole(guess).nickname).click();
				const response = await submit(page, '/submit-identification', () =>
					page.locator('.identification-phase .submit-btn').click()
				);
				expect(response.status(), await response.text()).toBe(200);
				voted++;
				await expect(host.locator('.vote-progress')).toContainText(String(voted));
			}
			expect(voted).toBe(7);
			await host.locator('button.publish-btn').click();
		});

		await test.step('所有人即時看到相同的最終結果', async () => {
			await everyone(({ page }) => expect(page.locator('.final-result-panel')).toBeVisible());

			const response = await host.request.get(`/api/room/${roomName}/final-result`);
			expect(response.status()).toBe(200);
			const final = (await response.json()) as {
				winner: string;
				xuYuanScore: number;
				allArtifacts: Array<{
					round: number;
					animal: string;
					isGenuine: boolean;
					voteRank: number | null;
				}>;
				identificationResults: Record<string, { success: boolean }>;
			};

			// 遊戲中由技能推算的真偽與排名，必須和結算一致
			for (let round = 1; round <= 3; round++) {
				const artifacts = final.allArtifacts.filter((artifact) => artifact.round === round);
				expect(
					[1, 2].map((rank) => artifacts.find((artifact) => artifact.voteRank === rank)?.animal)
				).toEqual(topTwoByRound[round - 1]);
				for (const artifact of artifacts) {
					const known = truthByRound[round - 1].get(artifact.animal);
					if (known !== undefined) expect(artifact.isGenuine, artifact.animal).toBe(known);
				}
			}
			expect(final.identificationResults).toMatchObject({
				laoChaoFeng: { success: true },
				xuYuan: { success: false },
				fangZhen: { success: true }
			});

			const title = await host.locator('.winner-title').innerText();
			expect(title).toContain(final.winner);
			await everyone(async ({ page }) => {
				await expect(page.locator('.winner-title')).toContainText(final.winner);
				await expect(page.locator('.score-value strong')).toHaveText(String(final.xuYuanScore));
				await expect(page.locator('.round-card')).toHaveCount(3);
				await expect(page.locator('.artifact-item')).toHaveCount(6);
			});
			await host.screenshot({ path: testInfo.outputPath('final-result.png'), fullPage: true });
		});

		await everyone(({ page, role }) =>
			expect(page.locator('html'), `${role}的畫面不應重新載入`).toHaveAttribute(
				'data-e2e-loaded',
				'true'
			)
		);
		expect(problems).toEqual([]);
	} finally {
		await Promise.all(players.map(({ context }) => context.close().catch(() => undefined)));
	}
}

/** 攻擊固定排在最後的人時，最後的人是黃煙煙；他先手時改為木戶加奈 */
const lastRole = (firstRole: Role): Role => (firstRole === '黃煙煙' ? '木戶加奈' : '黃煙煙');

test('8 人自選角色，使用所有技能完成三輪線上投票', async ({ browser }, testInfo) => {
	await playFullGame(browser, testInfo, {
		isPublic: false,
		priority: () => ACTION_PRIORITY,
		// 前兩輪攻擊最後行動的人；第三輪攻擊方震，許愿一起無法行動
		victim: (round, last) => (round === 3 ? '方震' : last),
		expectedBlocks: (firstRole) => {
			const last = lastRole(firstRole);
			return [`1:${last}`, `2:${lastRole(last)}`, '3:方震', '3:許愿'];
		}
	});
});

test('8 人公開房隨機分派角色，攻擊遞延到下一輪與姬云浮永久無法鑑定', async ({
	browser
}, testInfo) => {
	const finalVictim: Role = Math.random() < 0.5 ? '老朝奉' : '鄭國渠';
	await playFullGame(browser, testInfo, {
		isPublic: true,
		priority: (round) =>
			round === 1
				? ACTION_PRIORITY
				: round === 2
					? // 方震先行動，許愿排在藥不然之後
						['方震', '老朝奉', '鄭國渠', '藥不然', '許愿', '姬云浮', '木戶加奈', '黃煙煙']
					: ['藥不然', '老朝奉', '鄭國渠', '方震', '許愿', '姬云浮', '木戶加奈', '黃煙煙'],
		victim: (round) => (round === 1 ? '姬云浮' : round === 2 ? '方震' : finalVictim),
		expectedBlocks: (firstRole) => [
			// 姬云浮先手時，第一輪已行動完才被攻擊
			...(firstRole === '姬云浮' ? [] : ['1:姬云浮']),
			'2:姬云浮',
			'3:姬云浮',
			// 許愿尚未行動，當輪受影響；方震已行動，遞延到第三輪
			'2:許愿',
			'3:方震',
			`3:${finalVictim}`
		]
	});
});
