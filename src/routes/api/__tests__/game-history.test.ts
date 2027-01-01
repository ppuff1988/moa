import { getCurrentGame, getLastGame } from '$lib/server/current-game';
import { db } from '$lib/server/db';
import {
	gameActions,
	gameArtifacts,
	gameDiscussionNotes,
	gamePlayers,
	gameRounds,
	games,
	identificationVotes,
	roles,
	user
} from '$lib/server/db/schema';
import type { GameHistoryPage, GameReview } from '$lib/types/game-history';
import { and, eq, inArray } from 'drizzle-orm';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { API_BASE, createTestUser } from './helpers';

const ROLES = ['許愿', '黃煙煙', '方震', '木戶加奈', '老朝奉', '藥不然'];
const ANIMALS = ['鼠', '牛', '虎', '兔', '龍', '蛇', '馬', '羊', '猴', '雞', '狗', '豬'];
const MINUTE = 60_000;

describe('對局紀錄', () => {
	/** 前六人參加遊戲並依序扮演 ROLES，第七人沒有參加 */
	const users: { token: string; userId: number }[] = [];
	const roleIds: number[] = [];
	const gameIds: string[] = [];

	const get = async (path: string, who?: number) => {
		const response = await fetch(`${API_BASE}/api/user/games${path}`, {
			headers: who === undefined ? {} : { Authorization: `Bearer ${users[who].token}` }
		});
		return { response, data: await response.json() };
	};

	async function addGame(values: Partial<typeof games.$inferInsert> = {}) {
		const [game] = await db
			.insert(games)
			.values({
				roomName: `history-${crypto.randomUUID()}`,
				roomPassword: 'history',
				hostId: users[0].userId,
				status: 'finished',
				playerCount: 6,
				totalScore: 7,
				finishedAt: new Date(),
				...values
			})
			.returning();
		gameIds.push(game.id);
		const players = await db
			.insert(gamePlayers)
			.values(
				ROLES.map((_, index) => ({
					gameId: game.id,
					userId: users[index].userId,
					roleId: roleIds[index],
					isHost: index === 0
				}))
			)
			.returning();
		players.sort((a, b) => a.id - b.id);
		return { game, players };
	}

	/** 三輪都打完的對局：每輪四個獸首，第一、二名入選 */
	async function addPlayedGame() {
		const { game, players } = await addGame();
		const rounds = await db
			.insert(gameRounds)
			.values(
				[1, 2, 3].map((round) => ({
					gameId: game.id,
					round,
					phase: 'completed' as const,
					actionOrder: players.map(({ id }) => id).reverse(),
					startedAt: new Date(Date.UTC(2026, 11, 31, 13, round)),
					completedAt: new Date(Date.UTC(2026, 11, 31, 13, round + 1))
				}))
			)
			.returning();
		rounds.sort((a, b) => a.round - b.round);
		const artifacts = await db
			.insert(gameArtifacts)
			.values(
				ANIMALS.map((animal, index) => ({
					gameId: game.id,
					round: Math.floor(index / 4) + 1,
					animal,
					isGenuine: index % 2 === 0,
					votes: 4 - (index % 4),
					voteRank: index % 4 < 2 ? (index % 4) + 1 : null
				}))
			)
			.returning();
		artifacts.sort((a, b) => a.id - b.id);
		return { game, players, rounds, artifacts };
	}

	beforeAll(async () => {
		for (let index = 0; index < 7; index++) {
			users.push(await createTestUser(`-history-${index}`));
		}
		const rows = await db.select().from(roles).where(inArray(roles.name, ROLES));
		roleIds.push(...ROLES.map((name) => rows.find((role) => role.name === name)!.id));
	});

	afterEach(async () => {
		if (gameIds.length === 0) return;
		const ids = gameIds.splice(0);
		for (const table of [
			gameDiscussionNotes,
			identificationVotes,
			gameActions,
			gameRounds,
			gameArtifacts,
			gamePlayers
		]) {
			await db.delete(table).where(inArray(table.gameId, ids));
		}
		await db.delete(games).where(inArray(games.id, ids));
	});

	afterAll(async () => {
		await db.delete(user).where(
			inArray(
				user.id,
				users.map(({ userId }) => userId)
			)
		);
	});

	it('由新到舊分頁，不重複也不遺漏，且不含未完成的遊戲', async () => {
		const start = Date.UTC(2026, 11, 31, 12);
		const expected: string[] = [];
		for (let index = 0; index < 12; index++) {
			// 兩場同時結束時仍要有固定順序，換頁才不會漏掉
			const finishedAt = new Date(start + Math.floor(index / 2) * MINUTE);
			expected.push((await addGame({ finishedAt })).game.id);
		}
		await addGame({ status: 'terminated', totalScore: 0 });
		await addGame({ status: 'playing', finishedAt: null });

		const { response, data } = await get('', 0);
		expect(response.headers.get('cache-control')).toBe('private, no-store');
		const first = data as GameHistoryPage;
		expect(first.games).toHaveLength(10);
		expect(first.nextBefore).toBe(first.games[9].gameId);

		const second = (await get(`?before=${first.nextBefore}`, 0)).data as GameHistoryPage;
		expect(second.games).toHaveLength(2);
		expect(second.nextBefore).toBeNull();

		const all = [...first.games, ...second.games];
		expect(all.map(({ gameId }) => gameId).sort()).toEqual([...expected].sort());
		const times = all.map(({ finishedAt }) => finishedAt!);
		expect(times).toEqual([...times].sort().reverse());
	});

	it('列出本人的角色、勝負、人數與起訖時間', async () => {
		const { game } = await addPlayedGame();
		await db
			.update(games)
			.set({ finishedAt: new Date(Date.UTC(2026, 11, 31, 13, 43)) })
			.where(eq(games.id, game.id));

		const shared = {
			gameId: game.id,
			score: 7,
			playerCount: 6,
			startedAt: '2026-12-31T13:01:00.000Z',
			finishedAt: '2026-12-31T13:43:00.000Z'
		};
		expect((await get('', 1)).data.games).toEqual([
			{ ...shared, roleName: '黃煙煙', camp: 'good', won: true }
		]);
		expect((await get('', 4)).data.games).toEqual([
			{ ...shared, roleName: '老朝奉', camp: 'bad', won: false }
		]);
		expect((await get('', 6)).data).toEqual({ games: [], nextBefore: null });
	});

	it('回顧包含結算結果與本人的行動、筆記，不含其他人的私人內容，離開房間後仍可查看', async () => {
		const { game, players, rounds, artifacts } = await addPlayedGame();
		const [host, me] = players;
		await db.insert(gameActions).values([
			{
				gameId: game.id,
				roundId: rounds[0].id,
				playerId: me.id,
				ordering: 1,
				actionData: { type: 'identify_artifact', artifactName: '鼠首', result: true }
			},
			{
				gameId: game.id,
				roundId: rounds[0].id,
				playerId: host.id,
				ordering: 2,
				actionData: { type: 'identify_artifact', artifactName: '兔首', result: false }
			}
		]);
		await db.insert(gameDiscussionNotes).values([
			{
				gameId: game.id,
				roundId: rounds[0].id,
				ownerPlayerId: me.id,
				subjectPlayerId: players[4].id,
				artifactClaims: { [artifacts[0].id]: 'fake' },
				alignment: 'bad',
				roleGuess: '老朝奉',
				memo: '我的備註'
			},
			{
				gameId: game.id,
				roundId: rounds[0].id,
				ownerPlayerId: host.id,
				subjectPlayerId: me.id,
				memo: '房主的備註'
			}
		]);
		await db
			.update(gamePlayers)
			.set({ roomPresence: 'left', leftAt: new Date(), isOnline: false })
			.where(eq(gamePlayers.id, me.id));

		const { response, data } = await get(`/${game.id}`, 1);
		expect(response.status).toBe(200);
		expect(response.headers.get('cache-control')).toBe('private, no-store');
		const review = data as GameReview;
		expect(review).toMatchObject({ selfId: me.id, winner: '許愿陣營', xuYuanScore: 7 });
		expect(review.players.map(({ roleName }) => roleName)).toEqual(ROLES);
		// 只公開入選的獸首，與結算畫面相同
		expect(review.allArtifacts).toHaveLength(6);

		expect(review.rounds.map(({ roundNumber }) => roundNumber)).toEqual([1, 2, 3]);
		expect(review.rounds[0].actions).toEqual([
			expect.objectContaining({
				type: 'identify_artifact',
				data: expect.objectContaining({ artifactName: '鼠首', result: true })
			})
		]);
		expect(review.rounds[0].notes).toEqual([
			expect.objectContaining({
				subjectPlayerId: players[4].id,
				artifactClaims: { [artifacts[0].id]: 'fake' },
				alignment: 'bad',
				roleGuess: '老朝奉',
				memo: '我的備註'
			})
		]);
		expect(review.rounds[0].artifacts.map(({ animal }) => animal)).toEqual(ANIMALS.slice(0, 4));
		const body = JSON.stringify(data);
		for (const secret of ['房主的備註', '兔首', 'roomPassword', 'email']) {
			expect(body).not.toContain(secret);
		}
	});

	it('沒參加、還沒結算或不存在的對局一律找不到', async () => {
		const { game: finished } = await addGame();
		const { game: playing } = await addGame({ status: 'playing', finishedAt: null });
		const { game: terminated } = await addGame({ status: 'terminated' });

		for (const [id, who] of [
			[finished.id, 6],
			[playing.id, 0],
			[terminated.id, 0],
			[crypto.randomUUID(), 0],
			['not-a-game', 0]
		] as const) {
			const { response, data } = await get(`/${id}`, who);
			expect(response.status, `${id} / ${who}`).toBe(404);
			expect(data).toEqual({ message: '找不到這場對局' });
		}
		expect((await get('?before=not-a-game', 0)).response.status).toBe(400);
	});

	it('未登入不能查看', async () => {
		const { game } = await addGame();
		expect((await get('')).response.status).toBe(401);
		expect((await get(`/${game.id}`)).response.status).toBe(401);
	});

	describe('首頁的房間按鈕', () => {
		const me = () => users[2].userId;

		it('有還沒結束的房間時優先，不會帶到已經結束的舊局', async () => {
			const { game: old } = await addGame({ createdAt: new Date(Date.now() - 24 * 60 * MINUTE) });
			expect(await getCurrentGame(me())).toBeNull();
			expect(await getLastGame(me())).toMatchObject({ id: old.id, status: 'finished' });

			const { game: waiting } = await addGame({ status: 'waiting', finishedAt: null });
			expect(await getCurrentGame(me())).toMatchObject({ id: waiting.id, status: 'waiting' });
		});

		it('上一局只在結束一小時內、且還沒離開時提供', async () => {
			const { game } = await addGame({ finishedAt: new Date(Date.now() - 59 * MINUTE) });
			expect(await getLastGame(me())).toMatchObject({ id: game.id });

			await db
				.update(gamePlayers)
				.set({ roomPresence: 'left', leftAt: new Date() })
				.where(and(eq(gamePlayers.gameId, game.id), eq(gamePlayers.userId, me())));
			expect(await getLastGame(me())).toBeNull();
			expect(await getLastGame(users[3].userId)).toMatchObject({ id: game.id });

			await db
				.update(games)
				.set({ finishedAt: new Date(Date.now() - 61 * MINUTE) })
				.where(eq(games.id, game.id));
			expect(await getLastGame(users[3].userId)).toBeNull();
		});

		it('提前終止的房間不會出現', async () => {
			await addGame({ status: 'terminated' });
			expect(await getCurrentGame(me())).toBeNull();
			expect(await getLastGame(me())).toBeNull();
		});
	});
});
