import { db } from '$lib/server/db';
import { gamePlayers, games, roles, user } from '$lib/server/db/schema';
import type { RematchState } from '$lib/types/rematch';
import { and, eq, inArray } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { API_BASE, createTestRoom, createTestUser, joinTestRoom } from './helpers';

describe('再玩一局 API', () => {
	const users: { token: string; userId: number }[] = [];
	let room: Awaited<ReturnType<typeof createTestRoom>>;

	const send = async (method: string, path: string, who: number, body?: unknown) => {
		const response = await fetch(`${API_BASE}/api/room/${path}`, {
			method,
			headers: {
				Authorization: `Bearer ${users[who].token}`,
				'Content-Type': 'application/json'
			},
			body: body ? JSON.stringify(body) : undefined
		});
		return { status: response.status, data: await response.json() };
	};
	const rematch = (who: number, name = room.roomName) => send('POST', `${name}/rematch`, who);
	const state = async (who: number, name = room.roomName) =>
		(await send('GET', `${name}/rematch`, who)).data as RematchState;
	const gameNamed = async (name: string) =>
		(await db.select().from(games).where(eq(games.roomName, name)))[0];
	const endedGame = async () => (await db.select().from(games).where(eq(games.id, room.gameId)))[0];

	beforeAll(async () => {
		for (let index = 0; index < 4; index++) {
			const { token, userId } = await createTestUser(`-rematch-${index}`);
			users.push({ token, userId });
		}
	});

	beforeEach(async () => {
		// 前三人玩完一局，第四人不在房間裡
		room = await createTestRoom(users[0].token, {
			autoAssignRolesAndColors: true,
			onlineVotingEnabled: true
		});
		await joinTestRoom(users[1].token, room.roomName, room.password);
		await joinTestRoom(users[2].token, room.roomName, room.password);
		await db
			.update(games)
			.set({ status: 'finished', totalScore: 7, finishedAt: new Date() })
			.where(eq(games.id, room.gameId));
	});

	afterAll(async () => {
		const userIds = users.map(({ userId }) => userId);
		const owned = await db.select().from(games).where(inArray(games.hostId, userIds));
		const ids = owned.map(({ id }) => id);
		await db.delete(gamePlayers).where(inArray(gamePlayers.gameId, ids));
		await db.delete(games).where(inArray(games.id, ids));
		await db.delete(user).where(inArray(user.id, userIds));
	});

	it('房主開新局後沿用房號、密碼與設定，並保留上一局戰績', async () => {
		expect(await state(0)).toMatchObject({ status: 'none', canCreate: true });
		expect(await state(1)).toMatchObject({ status: 'none', canCreate: false });

		expect(await rematch(0)).toMatchObject({
			status: 200,
			data: { roomName: room.roomName, created: true }
		});

		const next = await gameNamed(room.roomName);
		expect(next).toMatchObject({
			status: 'waiting',
			roomPassword: room.password,
			hostId: users[0].userId,
			autoAssignRolesAndColors: true,
			onlineVotingEnabled: true,
			playerCount: 1,
			rematchOf: room.gameId
		});
		const ended = await endedGame();
		expect(ended).toMatchObject({ status: 'finished', totalScore: 7 });
		expect(ended.roomName).toMatch(new RegExp(`^${room.roomName}~`));
	});

	it('其他人免密碼加入，重複送出也不會出錯', async () => {
		await rematch(0);
		const archived = (await endedGame()).roomName;
		// 原房號與封存名稱都找得到上一局
		expect(await state(1)).toEqual({ status: 'open', canCreate: false, roomName: archived });
		expect(await state(1, archived)).toMatchObject({ status: 'open' });

		expect(await rematch(1, archived)).toMatchObject({ status: 200, data: { created: false } });
		expect(await rematch(2)).toMatchObject({ status: 200 });
		expect((await gameNamed(room.roomName)).playerCount).toBe(3);
	});

	it('多人同時按下只會開出一局', async () => {
		await db
			.update(gamePlayers)
			.set({ isOnline: false })
			.where(and(eq(gamePlayers.gameId, room.gameId), eq(gamePlayers.isHost, true)));

		const results = await Promise.all([rematch(0), rematch(1), rematch(2)]);
		expect(results.map(({ status }) => status)).toEqual([200, 200, 200]);
		expect(results.filter(({ data }) => data.created)).toHaveLength(1);
		const next = await db.select().from(games).where(eq(games.rematchOf, room.gameId));
		expect(next).toHaveLength(1);
		expect(next[0].playerCount).toBe(3);
	});

	it('已進入新局但沒收到回應時，重試仍會成功，不會多開或重複加入', async () => {
		await rematch(0);
		const archived = (await endedGame()).roomName;
		await rematch(1, archived);

		for (const who of [0, 1]) {
			for (const name of [room.roomName, archived]) {
				expect(await rematch(who, name)).toMatchObject({
					status: 200,
					data: { roomName: room.roomName, created: false }
				});
			}
		}
		const next = await db.select().from(games).where(eq(games.rematchOf, room.gameId));
		expect(next).toHaveLength(1);
		expect(next[0].playerCount).toBe(2);

		// 開始後重試也要能回到新局；離開新局的人則不能再免密碼進入
		await db.update(games).set({ status: 'playing' }).where(eq(games.id, next[0].id));
		expect((await rematch(1, archived)).status).toBe(200);
		await db.update(games).set({ status: 'waiting' }).where(eq(games.id, next[0].id));
		await send('POST', `${room.roomName}/leave`, 1);
		expect((await rematch(1, archived)).status).toBe(403);
	});

	it('同一人連按兩次只會開出一局，兩次都成功', async () => {
		const results = await Promise.all([rematch(0), rematch(0)]);
		expect(results.map(({ status }) => status)).toEqual([200, 200]);
		expect(results.filter(({ data }) => data.created)).toHaveLength(1);
	});

	it('原房主還在時其他人不能開新局，離開後可以，並成為新房主', async () => {
		expect((await rematch(1)).status).toBe(403);
		await send('POST', `${room.roomName}/leave`, 0);
		expect(await state(1)).toMatchObject({ canCreate: true });
		expect((await rematch(1)).status).toBe(200);
		expect((await gameNamed(room.roomName)).hostId).toBe(users[1].userId);
	});

	it('已離開的人可用原房號與密碼加入', async () => {
		await send('POST', `${room.roomName}/leave`, 2);
		await rematch(0);
		expect((await rematch(2)).status).toBe(403);
		const joined = await send('POST', 'join', 2, {
			roomName: room.roomName,
			password: room.password
		});
		expect(joined.status).toBe(200);
	});

	it('新局開始前就散場時，還在看結果的人可以再開一次', async () => {
		await rematch(0);
		await send('POST', `${room.roomName}/leave`, 0);
		expect(await state(1)).toMatchObject({ status: 'none', canCreate: true });
		expect((await rematch(1)).status).toBe(200);
		expect(await gameNamed(room.roomName)).toMatchObject({
			status: 'waiting',
			hostId: users[1].userId
		});
	});

	it('新局已開始就不能加入', async () => {
		await rematch(0);
		await db.update(games).set({ status: 'playing' }).where(eq(games.roomName, room.roomName));
		expect(await state(1)).toMatchObject({ status: 'closed' });
		expect((await rematch(1)).status).toBe(409);
	});

	it('遊戲未結束或不是這局的玩家都不能使用', async () => {
		expect((await rematch(3)).status).toBe(403);
		await db.update(games).set({ status: 'playing' }).where(eq(games.id, room.gameId));
		expect((await rematch(0)).status).toBeGreaterThanOrEqual(400);
		expect((await endedGame()).roomName).toBe(room.roomName);
	});

	it('可以連續再玩好幾局', async () => {
		await rematch(0);
		const second = await gameNamed(room.roomName);
		await db.update(games).set({ status: 'finished' }).where(eq(games.id, second.id));
		expect((await rematch(0)).data).toMatchObject({ roomName: room.roomName, created: true });
		expect((await gameNamed(room.roomName)).rematchOf).toBe(second.id);
	});

	it('其他人已經再玩了好幾局，還停在第一局的人仍找得到結果', async () => {
		await rematch(0);
		const archived = (await endedGame()).roomName;
		await rematch(1);
		const second = await gameNamed(room.roomName);
		await db.update(games).set({ status: 'finished' }).where(eq(games.id, second.id));
		await rematch(0);
		expect((await gameNamed(room.roomName)).rematchOf).toBe(second.id);

		expect(await state(2)).toEqual({ status: 'closed', canCreate: false, roomName: archived });
		expect((await rematch(2)).status).toBe(409);
		// 其他人各自找到自己剛玩完的那一局，沒玩過的人仍不能使用
		expect(await state(1)).toMatchObject({ status: 'open' });
		expect((await rematch(3)).status).toBe(403);
	});

	it('同房號的兩局分開計算勝敗，進新局不影響上一局戰績', async () => {
		const stats = async (who: number) => {
			const response = await fetch(`${API_BASE}/api/user/stats`, {
				headers: { Authorization: `Bearer ${users[who].token}` }
			});
			return response.json();
		};
		const [role] = await db.select().from(roles).where(eq(roles.name, '許愿'));
		const finish = async (gameId: string, totalScore: number, finishedAt: Date) => {
			await db.update(gamePlayers).set({ roleId: role.id }).where(eq(gamePlayers.gameId, gameId));
			await db
				.update(games)
				.set({ status: 'finished', totalScore, finishedAt })
				.where(eq(games.id, gameId));
		};
		const before = [await stats(0), await stats(1)];

		await finish(room.gameId, 7, new Date('2030-01-01T00:00:00Z'));
		await rematch(0);
		await rematch(1);
		const second = await gameNamed(room.roomName);
		await finish(second.id, 3, new Date('2030-01-01T01:00:00Z'));

		for (const who of [0, 1]) {
			const after = await stats(who);
			expect(after.totalGames - before[who].totalGames).toBe(2);
			expect(after.totalWins - before[who].totalWins).toBe(1);
			expect(after.recentGames.slice(0, 2)).toMatchObject([
				{ gameId: second.id, score: 3, result: '失敗' },
				{ gameId: room.gameId, score: 7, result: '勝利' }
			]);
		}
	});
});
