import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq, inArray, sql } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { gamePlayers, games, user } from '$lib/server/db/schema';
import type { GameStatus } from '$lib/types/game';
import { runAllPlayersOnlineTransaction } from '$lib/server/api-helpers';
import { API_BASE, createTestUser } from './helpers';

const INVITE = 'https://discord.gg/PublicRoomTest';

describe('公開房', () => {
	const members: { token: string; userId: number }[] = [];
	const gameIds: string[] = [];

	beforeAll(async () => {
		for (let i = 0; i < 9; i++) members.push(await createTestUser(`-public-${i}`));
	});

	afterAll(async () => {
		if (gameIds.length) {
			await db.delete(gamePlayers).where(inArray(gamePlayers.gameId, gameIds));
			await db.delete(games).where(inArray(games.id, gameIds));
		}
		await db.delete(user).where(
			inArray(
				user.id,
				members.map((member) => member.userId)
			)
		);
	});

	async function call(actor: number, method: string, path: string, body?: unknown) {
		const response = await fetch(`${API_BASE}/api/${path}`, {
			method,
			headers: {
				Authorization: `Bearer ${members[actor].token}`,
				'Content-Type': 'application/json'
			},
			body: body === undefined ? undefined : JSON.stringify(body)
		});
		return { status: response.status, headers: response.headers, body: await response.json() };
	}

	const join = (actor: number, roomName: string, password?: string) =>
		call(actor, 'POST', 'room/join', { roomName, password });

	async function createRoom(actor: number, settings: Record<string, unknown> = {}) {
		const result = await call(actor, 'POST', 'room/create', {
			isPublic: true,
			discordInviteUrl: INVITE,
			autoAssignRolesAndColors: true,
			...settings
		});
		if (result.status === 201) gameIds.push(result.body.gameId);
		return result;
	}

	/** 建立公開房並讓指定人數在線入座 */
	async function openRoom(size: number, status: GameStatus = 'waiting') {
		const { body } = await createRoom(0);
		for (let actor = 1; actor < size; actor++) {
			expect((await join(actor, body.roomName)).status).toBe(200);
		}
		await db
			.update(gamePlayers)
			.set({ isOnline: true, offlineSince: null })
			.where(eq(gamePlayers.gameId, body.gameId));
		if (status !== 'waiting') {
			await db.update(games).set({ status }).where(eq(games.id, body.gameId));
		}
		return { roomName: body.roomName as string, gameId: body.gameId as string };
	}

	/** 每項測試結束後讓所有人空出席位 */
	async function closeRooms() {
		if (gameIds.length === 0) return;
		await db.update(games).set({ status: 'terminated' }).where(inArray(games.id, gameIds));
	}

	const readGame = async (gameId: string) =>
		(await db.select().from(games).where(eq(games.id, gameId)))[0];

	const setPlayer = (gameId: string, actor: number, values: object) =>
		db
			.update(gamePlayers)
			.set(values)
			.where(
				sql`${gamePlayers.gameId} = ${gameId} AND ${gamePlayers.userId} = ${members[actor].userId}`
			);

	const offlineFor = (seconds: number) => ({
		isOnline: false,
		offlineSince: sql`NOW() - make_interval(secs => ${seconds})`
	});

	describe('建房與加入', () => {
		it('固定自動分派、線上投票與隨機座位，不存密碼並記住連結', async () => {
			const created = await createRoom(0, {
				password: 'ignored',
				autoAssignRolesAndColors: false,
				onlineVotingEnabled: false,
				seatingMode: 'manual'
			});
			expect(created.status).toBe(201);
			expect(JSON.stringify(created.body)).not.toContain('discord');
			expect(await readGame(created.body.gameId)).toMatchObject({
				isPublic: true,
				roomPassword: null,
				discordInviteUrl: INVITE,
				autoAssignRolesAndColors: true,
				onlineVotingEnabled: true,
				seatingMode: 'random'
			});
			const [host] = await db.select().from(user).where(eq(user.id, members[0].userId));
			expect(host.defaultDiscordInviteUrl).toBe(INVITE);

			const [seat] = await db
				.select()
				.from(gamePlayers)
				.where(eq(gamePlayers.gameId, created.body.gameId));
			expect(seat).toMatchObject({ isOnline: false, offlineSince: expect.any(Date) });
			await closeRooms();
		});

		it('沒有連結或格式錯誤時不建立', async () => {
			for (const discordInviteUrl of [undefined, '', 'https://example.com/a']) {
				expect((await createRoom(0, { discordInviteUrl })).status).toBe(400);
			}
		});

		it('列表只有可公開欄位，房主離線、額滿、選角或自己被封鎖時不顯示', async () => {
			const { roomName, gameId } = await openRoom(3);
			const find = async () => {
				const { body, headers } = await call(8, 'GET', 'room/public');
				expect(headers.get('cache-control')).toBe('private, no-store');
				return body.rooms.find((room: { roomName: string }) => room.roomName === roomName);
			};
			expect(await find()).toEqual({
				roomName,
				hostNickname: 'Test User -public-0',
				playerCount: 3,
				maxPlayers: 8
			});

			await setPlayer(gameId, 0, { isOnline: false });
			expect(await find()).toBeUndefined();
			// 只是隱藏，仍可用房號加入，密碼多填也不影響
			expect((await join(7, roomName, 'anything')).status).toBe(200);
			await setPlayer(gameId, 0, { isOnline: true });

			for (const values of [
				{ playerCount: 8 },
				{ status: 'selecting' as const },
				{ blockedUserIds: [members[8].userId] }
			]) {
				const before = await readGame(gameId);
				await db.update(games).set(values).where(eq(games.id, gameId));
				expect(await find()).toBeUndefined();
				await db
					.update(games)
					.set({
						playerCount: before.playerCount,
						status: before.status,
						blockedUserIds: before.blockedUserIds
					})
					.where(eq(games.id, gameId));
			}
			expect(await find()).toBeDefined();
			expect((await fetch(`${API_BASE}/api/room/public`)).status).toBe(401);
			await closeRooms();
		});

		it('私人房沒填密碼與密碼錯誤分開回應', async () => {
			const { body } = await createRoom(0, { isPublic: false, password: 'secret' });
			expect((await join(1, body.roomName)).status).toBe(400);
			expect((await join(1, body.roomName, 'wrong')).status).toBe(401);
			expect((await join(1, body.roomName, 'secret')).status).toBe(200);
			await closeRooms();
		});

		it('只要一間是公開房就只能待一間；兩間私人房不受限', async () => {
			const { roomName } = await openRoom(2);
			expect(await join(1, roomName)).toMatchObject({ body: { code: 'ALREADY_IN_ROOM' } });
			expect(await createRoom(1, { isPublic: false, password: 'secret' })).toMatchObject({
				status: 409,
				body: { code: 'IN_OTHER_ROOM' }
			});
			const first = await createRoom(2, { isPublic: false, password: 'secret' });
			const second = await createRoom(2, { isPublic: false, password: 'secret' });
			expect([first.status, second.status]).toEqual([201, 201]);
			expect(await join(2, roomName)).toMatchObject({
				status: 409,
				body: { code: 'IN_OTHER_ROOM' }
			});
			await closeRooms();
		});

		it('同時加入兩間、或同時建房與加入，只占一個席位', async () => {
			const first = await openRoom(1);
			const second = await createRoom(1);
			for (let round = 0; round < 3; round++) {
				const statuses = (
					await Promise.all([join(2, first.roomName), join(2, second.body.roomName)])
				).map((result) => result.status);
				expect(statuses.sort()).toEqual([200, 409]);
				await db.delete(gamePlayers).where(eq(gamePlayers.userId, members[2].userId));
			}
			const mixed = await Promise.all([createRoom(3), join(3, first.roomName)]);
			expect(mixed.filter((result) => result.status === 409)).toHaveLength(1);
			await closeRooms();
		});
	});

	describe('Discord 連結', () => {
		it('只有房內成員讀得到，其他回應都不含連結或封鎖名單', async () => {
			const { roomName } = await openRoom(2);
			expect(await call(0, 'GET', `room/${roomName}/discord`)).toMatchObject({
				status: 200,
				body: { discordInviteUrl: INVITE, canEdit: true }
			});
			const member = await call(1, 'GET', `room/${roomName}/discord`);
			expect(member.body).toEqual({ discordInviteUrl: INVITE, canEdit: false });
			expect(member.headers.get('cache-control')).toBe('private, no-store');
			expect((await call(8, 'GET', `room/${roomName}/discord`)).status).toBe(403);

			const room = JSON.stringify((await call(1, 'GET', `room/${roomName}`)).body);
			const list = JSON.stringify((await call(1, 'GET', 'room/public')).body);
			for (const text of [room, list]) expect(text).not.toMatch(/discord|blocked|password/i);
			await closeRooms();
		});

		it('只有房主能更換；公開房不可清空，私人房可以', async () => {
			const { roomName, gameId } = await openRoom(2);
			const change = (actor: number, room: string, discordInviteUrl: unknown) =>
				call(actor, 'PATCH', `room/${room}/discord`, { discordInviteUrl });
			expect((await change(1, roomName, 'discord.gg/New1')).status).toBe(403);
			expect((await change(0, roomName, '')).status).toBe(400);
			expect((await change(0, roomName, 'https://example.com')).status).toBe(400);
			expect((await change(0, roomName, 'discord.gg/New1')).status).toBe(200);
			expect((await readGame(gameId)).discordInviteUrl).toBe('https://discord.gg/New1');

			await db.update(games).set({ status: 'finished' }).where(eq(games.id, gameId));
			expect((await change(0, roomName, 'discord.gg/New2')).status).toBe(409);
			expect((await call(1, 'GET', `room/${roomName}/discord`)).status).toBe(409);
			await closeRooms();

			const priv = await createRoom(0, { isPublic: false, password: 'secret' });
			expect((await change(0, priv.body.roomName, '')).status).toBe(200);
			expect((await readGame(priv.body.gameId)).discordInviteUrl).toBeNull();
			const [host] = await db.select().from(user).where(eq(user.id, members[0].userId));
			expect(host.defaultDiscordInviteUrl).toBeNull();
			await closeRooms();
		});
	});

	describe('移出與封鎖', () => {
		const kick = (roomName: string, body: object) => call(0, 'POST', `room/${roomName}/kick`, body);

		it('只移出可再加入；同時封鎖後要解除才能加入', async () => {
			const { roomName, gameId } = await openRoom(3);
			const targetUserId = members[1].userId;
			expect((await kick(roomName, { targetUserId })).status).toBe(200);
			expect((await join(1, roomName)).status).toBe(200);

			expect((await kick(roomName, { targetUserId, blockRejoin: true })).status).toBe(200);
			expect((await readGame(gameId)).blockedUserIds).toEqual([targetUserId]);
			expect(await join(1, roomName)).toMatchObject({
				status: 403,
				body: { code: 'ROOM_BLOCKED' }
			});

			expect((await call(2, 'GET', `room/${roomName}/blocks`)).status).toBe(403);
			expect((await call(0, 'GET', `room/${roomName}/blocks`)).body).toEqual({
				players: [{ userId: targetUserId, nickname: 'Test User -public-1' }]
			});
			for (let i = 0; i < 2; i++) {
				const path = `room/${roomName}/blocks/${targetUserId}`;
				expect((await call(0, 'DELETE', path)).status).toBe(200);
			}
			expect((await join(1, roomName)).status).toBe(200);
			await closeRooms();
		});

		it('對方重新加入後，舊的移出請求不會踢到新席位', async () => {
			const { roomName, gameId } = await openRoom(2);
			const seatOf = async () =>
				(await db.select().from(gamePlayers).where(eq(gamePlayers.gameId, gameId))).find(
					(player) => player.userId === members[1].userId
				)!.id;
			const targetPlayerId = await seatOf();
			const targetUserId = members[1].userId;
			await kick(roomName, { targetUserId, targetPlayerId });
			await join(1, roomName);
			expect(await seatOf()).not.toBe(targetPlayerId);
			expect((await kick(roomName, { targetUserId, targetPlayerId })).status).toBe(409);
			await closeRooms();
		});

		it('私人房不能封鎖，封鎖設定只接受布林值，開局後名單不可用', async () => {
			const { roomName, gameId } = await openRoom(2);
			const targetUserId = members[1].userId;
			expect((await kick(roomName, { targetUserId, blockRejoin: 'yes' })).status).toBe(400);
			await db.update(games).set({ status: 'playing' }).where(eq(games.id, gameId));
			expect((await call(0, 'GET', `room/${roomName}/blocks`)).status).toBe(409);
			await closeRooms();

			const { body } = await createRoom(0, { isPublic: false, password: 'secret' });
			await join(1, body.roomName, 'secret');
			expect((await kick(body.roomName, { targetUserId, blockRejoin: true })).status).toBe(400);
			await closeRooms();
		});
	});

	describe('再玩一局', () => {
		const rematch = (actor: number, roomName: string) =>
			call(actor, 'POST', `room/${roomName}/rematch`);

		it('沿用公開設定、連結與封鎖名單，已加入的人重試也會成功', async () => {
			const { roomName, gameId } = await openRoom(3, 'finished');
			await db
				.update(games)
				.set({ blockedUserIds: [members[3].userId] })
				.where(eq(games.id, gameId));

			const created = await rematch(0, roomName);
			expect(created).toMatchObject({ status: 200, body: { roomName, created: true } });
			expect(JSON.stringify(created.body)).not.toContain('discord');
			const [next] = await db.select().from(games).where(eq(games.rematchOf, gameId));
			gameIds.push(next.id);
			expect(next).toMatchObject({
				roomName,
				status: 'waiting',
				isPublic: true,
				roomPassword: null,
				discordInviteUrl: INVITE,
				blockedUserIds: [members[3].userId]
			});
			const [seat] = await db.select().from(gamePlayers).where(eq(gamePlayers.gameId, next.id));
			expect(seat).toMatchObject({ isOnline: false, offlineSince: expect.any(Date) });

			expect((await rematch(1, roomName)).status).toBe(200);
			expect((await rematch(1, roomName)).status).toBe(200);
			expect(await join(3, roomName)).toMatchObject({
				status: 403,
				body: { code: 'ROOM_BLOCKED' }
			});
			expect((await readGame(next.id)).playerCount).toBe(2);
			await closeRooms();
		});

		it('還在另一個房間時不能開新局或加入，離開後可以', async () => {
			const { roomName, gameId } = await openRoom(2, 'finished');
			const others: string[] = [];
			for (const actor of [0, 1]) {
				const { body } = await createRoom(actor, { isPublic: false, password: 'secret' });
				others.push(body.roomName);
			}
			const inOtherRoom = { status: 409, body: { code: 'IN_OTHER_ROOM' } };

			expect(await rematch(0, roomName)).toMatchObject(inOtherRoom);
			expect((await readGame(gameId)).roomName).toBe(roomName);
			await call(0, 'POST', `room/${others[0]}/leave`);
			expect((await rematch(0, roomName)).status).toBe(200);
			const [next] = await db.select().from(games).where(eq(games.rematchOf, gameId));
			gameIds.push(next.id);

			expect(await rematch(1, roomName)).toMatchObject(inOtherRoom);
			await call(1, 'POST', `room/${others[1]}/leave`);
			expect((await rematch(1, roomName)).status).toBe(200);
			await closeRooms();
		});
	});

	describe('結束這局', () => {
		const end = (actor: number, roomName: string) => call(actor, 'POST', `room/${roomName}/end`);
		const canEnd = async (actor: number, roomName: string) =>
			(await call(actor, 'GET', `room/${roomName}`)).body.canEndGame;

		it('離線滿 180 秒才可以；普通玩家跑掉時只有房主能結束', async () => {
			const { roomName, gameId } = await openRoom(6, 'playing');
			expect(await end(0, roomName)).toMatchObject({
				status: 409,
				body: { code: 'END_NOT_ALLOWED' }
			});

			await setPlayer(gameId, 5, offlineFor(175));
			expect(await canEnd(0, roomName)).toBe(false);
			await setPlayer(gameId, 5, { isOnline: false, offlineSince: null });
			expect(await canEnd(0, roomName)).toBe(false);

			await setPlayer(gameId, 5, offlineFor(180));
			expect([await canEnd(0, roomName), await canEnd(1, roomName)]).toEqual([true, false]);
			expect((await end(1, roomName)).status).toBe(403);
			expect((await end(8, roomName)).status).toBe(403);
			expect((await end(0, roomName)).status).toBe(200);
			expect(await readGame(gameId)).toMatchObject({
				status: 'terminated',
				finishedAt: expect.any(Date)
			});
			expect(await end(0, roomName)).toMatchObject({ status: 409, body: { code: 'GAME_ENDED' } });

			const current = await call(1, 'GET', 'user/current-game');
			expect(current.body.game?.id).not.toBe(gameId);
		});

		it('房主跑掉時其他玩家可以結束；離房同樣從 180 秒起算', async () => {
			const { roomName, gameId } = await openRoom(6, 'playing');
			const leftFor = (seconds: number) => ({
				roomPresence: 'left' as const,
				isOnline: false,
				leftAt: sql`(NOW() AT TIME ZONE 'UTC') - make_interval(secs => ${seconds})`
			});
			await setPlayer(gameId, 0, leftFor(175));
			expect(await canEnd(1, roomName)).toBe(false);
			await setPlayer(gameId, 0, leftFor(180));
			expect(await canEnd(1, roomName)).toBe(true);
			expect((await end(1, roomName)).status).toBe(200);
		});

		it('同時結束只成功一次，結束後的投票與換階段都被拒絕', async () => {
			const { roomName, gameId } = await openRoom(6, 'playing');
			await setPlayer(gameId, 5, offlineFor(200));
			const results = await Promise.all([end(0, roomName), end(0, roomName)]);
			expect(results.map((result) => result.status).sort()).toEqual([200, 409]);
			for (const path of ['start-voting', 'calculate-settlement', 'start']) {
				const late = await call(0, 'POST', `room/${roomName}/${path}`, {});
				expect(late.status).toBeGreaterThanOrEqual(400);
			}
			// 已通過前置檢查、結束後才取得鎖的請求也不能寫入
			const late = await runAllPlayersOnlineTransaction(gameId, 'playing', async () => 'written');
			expect('error' in late && late.error.status).toBe(409);
			expect((await readGame(gameId)).status).toBe('terminated');
		});

		it('私人房沒有這項功能', async () => {
			const { body } = await createRoom(0, { isPublic: false, password: 'secret' });
			await db.update(games).set({ status: 'playing' }).where(eq(games.id, body.gameId));
			expect((await end(0, body.roomName)).status).toBe(400);
			expect(await canEnd(0, body.roomName)).toBe(false);
			await closeRooms();
		});
	});
});
