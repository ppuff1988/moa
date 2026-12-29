import { expect, test, type BrowserContext, type Page, type Response } from '@playwright/test';
import { createTestUser, createTestUsersInDatabase } from './helpers';
import { joinRoomThroughUi } from './smoke/fixtures';

/**
 * 8 個手機畫面同時開著，從登入到結算全部用點的完成一局線上投票。
 *
 * 行動順序與目標由測試決定，因此每個技能的影響都能事先推算；任何一步沒有生效就失敗。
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
	swapped: boolean;
	blockedAnimal: string | null;
	attacked: Set<Role>;
	/** 由鑑定結果反推的真偽 */
	truth: Map<string, boolean>;
	/** 許愿與姬云浮在交換後鑑定同一個獸首的結果 */
	afterSwap: Map<Role, boolean>;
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
				new URL(candidate.url()).pathname.endsWith(path) && candidate.request().method() === 'POST'
		),
		action()
	]);
	return response;
}

async function expectToast(page: Page, text: string) {
	await expect(page.locator('.toast-message', { hasText: text }).first()).toBeVisible();
}

test('8 人全程操作畫面，使用所有技能完成三輪線上投票', async ({ browser }, testInfo) => {
	test.setTimeout(360_000);

	const timestamp = Date.now();
	const users = ROLES.map((_, index) => createTestUser(`ui${index}`, timestamp));
	const players: Player[] = [];
	const problems: string[] = [];

	const watch = (page: Page, role: Role) => {
		page.on('pageerror', (error) => problems.push(`${role}：${error.message}`));
		page.on('response', (response) => {
			if (response.status() >= 500)
				problems.push(`${role}：${response.status()} ${response.url()}`);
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
			watch(page, role);
			players.push({
				role,
				color: COLORS[index],
				nickname: users[index].nickname,
				context,
				page,
				chips: 0
			});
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
			await host.locator('#roomPassword').fill('full-game');
			const onlineVoting = host
				.locator('.room-option-card')
				.filter({ has: host.locator('strong', { hasText: exactText('線上投票') }) });
			await onlineVoting.click();
			await expect(onlineVoting.locator('input')).toBeChecked();
			const created = await submit(host, '/api/room/create', () =>
				host.locator('.room-form').getByRole('button', { name: '創建房間' }).click()
			);
			expect(created.status()).toBe(201);
			await expect(host).toHaveURL(/\/room\/[^/]+\/lobby$/);
		});
		const roomName = new URL(host.url()).pathname.split('/')[2];

		await test.step('選擇角色與顏色後開始', async () => {
			for (const { page } of players.slice(1)) {
				await joinRoomThroughUi(page, roomName, 'full-game');
			}
			await everyone(({ page }) => expect(page.getByTestId('player-item')).toHaveCount(8));
			await host.getByRole('button', { name: '選擇角色' }).click();

			for (const [index, { page, role, color }] of players.entries()) {
				await page.locator('select.selection-dropdown').first().selectOption({ label: role });
				await page.locator('select.color-dropdown').selectOption(color);
				const locked = await submit(page, '/lock-role', () =>
					page.locator('button.confirm-btn', { hasText: '鎖定' }).click()
				);
				expect(locked.status(), await locked.text()).toBe(200);
				// 其他人的畫面即時看到已鎖定的人數
				await expect(host.locator('.lock-status.locked')).toHaveCount(index + 1);
			}

			await host.getByRole('button', { name: '開始遊戲' }).click();
			await everyone(async ({ page, role }) => {
				await expect(page).toHaveURL(/\/game$/);
				await expect(page.locator('.game-container')).toBeVisible();
				await expect(page.locator('.game-container')).toContainText(role);
				await markLoaded(page);
			});
		});

		const truthByRound: Array<Map<string, boolean>> = [];
		const topTwoByRound: string[][] = [];
		const naturalBlocks = new Map<Role, number>();
		let swapComparisons = 0;

		/** 目前輪到誰，以每個人的畫面為準，不重新整理也必須一致 */
		const expectTurn = (player: Player) =>
			everyone(({ page }) =>
				expect(page.locator('.current-player .player-name')).toHaveText(exactText(player.nickname))
			);

		async function identify(player: Player, animal: string, state: RoundState) {
			const { page, role } = player;
			await beastCard(page, animal).click();
			await expect(page.getByText(`確定要鑑定 ${animal}首 嗎`)).toBeVisible();
			const response = await submit(page, '/identify-artifact', () =>
				page.getByRole('button', { name: '確認', exact: true }).click()
			);

			const mustFail = state.attacked.has(role) || state.blockedAnimal === animal;
			if (mustFail || (NATURALLY_BLOCKED.includes(role) && response.status() === 403)) {
				expect(response.status(), `${role}應無法鑑定${animal}首`).toBe(403);
				if (!mustFail) naturalBlocks.set(role, (naturalBlocks.get(role) ?? 0) + 1);
				await expectToast(page, `${animal}首無法鑑定`);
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
			state.truth.set(animal, genuine);
			if (state.swapped) state.afterSwap.set(role, result.isGenuine);
		}

		async function useSkill(player: Player, state: RoundState, animals: string[], victim: Role) {
			const { page, role } = player;
			if (!['方震', '老朝奉', '藥不然', '鄭國渠'].includes(role)) return;
			const completed = page.locator('.skill-phase .skill-status.completed');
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
				const response = await submit(page, '/identify-player', () =>
					playerButton(page, '.skill-phase', target.nickname).click()
				);
				if (state.attacked.has(role)) {
					expect(response.status(), '被攻擊的方震應無法鑑定玩家').toBe(403);
				} else {
					expect(response.status(), await response.text()).toBe(200);
					await expectToast(page, `你鑑定了 ${target.nickname}，陣營：${camp}`);
				}
			} else if (role === '老朝奉') {
				const response = await submit(page, '/swap-artifacts', () =>
					page.getByRole('button', { name: '執行交換技能' }).click()
				);
				expect(response.status(), await response.text()).toBe(200);
				state.swapped = true;
			} else if (role === '藥不然') {
				const response = await submit(page, '/attack-player', () =>
					playerButton(page, '.skill-phase', byRole(victim).nickname).click()
				);
				expect(response.status(), await response.text()).toBe(200);
				await expectToast(page, `成功攻擊 ${byRole(victim).nickname}`);
				state.attacked.add(victim);
				// 方震被攻擊時，許愿同時無法行動
				if (victim === '方震') state.attacked.add('許愿');
			} else {
				const target = animals[2];
				await beastCard(page, target).click();
				const response = await submit(page, '/block-artifact', () =>
					page.getByRole('button', { name: `確認封鎖${target}首` }).click()
				);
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

			const blockedNotice = page.getByText('你被藥不然攻擊了！');
			if (state.attacked.has(role)) {
				await expect(blockedNotice).toBeVisible();
				await page.getByRole('button', { name: '我知道了' }).click();
			}
			await expect(blockedNotice).toBeHidden();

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
		for (let round = 1; round <= 3; round++) {
			await test.step(`第 ${round} 輪`, async () => {
				await everyone(async ({ page }) => {
					await expect(page.locator('.beast-heads-section .section-title')).toContainText(
						['一', '二', '三'][round - 1]
					);
					await expect(page.locator('.current-player .player-name')).toBeVisible();
				});
				const currentName = (await host.locator('.current-player .player-name').innerText()).trim();
				const current = players.find((player) => player.nickname === currentName)!;
				// 上一輪最後行動的人先手
				if (first) expect(current.role).toBe(first.role);
				else testInfo.annotations.push({ type: '首位玩家', description: current.role });

				const order = [
					current,
					...ACTION_PRIORITY.filter((role) => role !== current.role).map(byRole)
				];
				const last = order[order.length - 1];
				// 前兩輪攻擊最後行動的人；第三輪攻擊方震，許愿會一起無法行動
				const victim: Role = round === 3 ? '方震' : last.role;

				// 不能鑑定獸首的方震先手時，他的獸首區會收合，因此從等待中的玩家讀取
				const cards = order[1].page.locator('.beast-card .beast-name');
				await expect(cards).toHaveCount(4);
				const animals = (await cards.allInnerTexts()).map((name) => name.trim());
				const state: RoundState = {
					swapped: false,
					blockedAnimal: null,
					attacked: new Set(),
					truth: new Map(),
					afterSwap: new Map()
				};

				for (const [index, player] of order.entries()) {
					await takeTurn(player, order[index + 1], state, animals, victim);
				}
				first = last;
				truthByRound.push(state.truth);
				expect(state.swapped).toBe(true);
				expect(state.blockedAnimal).not.toBeNull();
				expect(state.attacked.size).toBe(round === 3 ? 2 : 1);

				// 交換後，許愿看到相反的結果，姬云浮不受影響
				const xuYuan = state.afterSwap.get('許愿');
				const jiYunFu = state.afterSwap.get('姬云浮');
				if (xuYuan !== undefined && jiYunFu !== undefined && !state.attacked.has('許愿')) {
					expect(state.truth.get(animals[0])).toBe(jiYunFu);
					swapComparisons++;
				}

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
						watch(absent.page, absent.role);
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
							.filter({ has: page.locator('h5', { hasText: exactText(`${animal}首`) }) });
						await expect(card.locator('.detailed-vote-total')).toHaveText(
							new RegExp(`^\\s*${total}\\D*$`)
						);
					}
					for (const [index, name] of topTwoByRound[round - 1].entries()) {
						await expect(
							page.locator(`.detailed-result-card.${index === 0 ? 'top-one' : 'top-two'} h5`)
						).toHaveText(exactText(`${name}首`));
					}
				});
				await host.screenshot({ path: testInfo.outputPath(`round-${round}-result.png`) });

				if (round < 3) await host.locator('button.start-round-btn').click();
			});
		}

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
});
