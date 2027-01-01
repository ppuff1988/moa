import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq, inArray } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { gamePlayers, games, roles, user } from '$lib/server/db/schema';
import type { GameStatus } from '$lib/types/game';
import { kickRoomPlayer } from '$lib/server/game-room-kick';
import { API_BASE, createTestRoom, createTestUser, joinTestRoom } from './helpers';

describe('房間成員異動一致性', () => {
	const members: { token: string; userId: number }[] = [];
	const gameIds: string[] = [];
	let roleId: number;

	beforeAll(async () => {
		for (let i = 0; i < 9; i++) members.push(await createTestUser(`-membership-${i}`));
		[{ id: roleId }] = await db.select().from(roles).where(eq(roles.name, '許愿'));
	});

	afterAll(async () => {
		if (gameIds.length) {
			await db.delete(gamePlayers).where(inArray(gamePlayers.gameId, gameIds));
			await db.delete(games).where(inArray(games.id, gameIds));
		}
		await db.delete(user).where(
			inArray(
				user.id,
				members.map((m) => m.userId)
			)
		);
	});

	const post = (actor: number, path: string, body: unknown = {}) =>
		fetch(`${API_BASE}/api/room/${path}`, {
			method: 'POST',
			headers: {
				Authorization: `Bearer ${members[actor].token}`,
				'Content-Type': 'application/json'
			},
			body: JSON.stringify(body)
		});

	async function createRoom(size: number, status: GameStatus = 'waiting') {
		const room = await createTestRoom(members[0].token);
		gameIds.push(room.gameId);
		for (const member of members.slice(1, size)) {
			await joinTestRoom(member.token, room.roomName, room.password);
		}
		if (status !== 'waiting') {
			await db.update(games).set({ status }).where(eq(games.id, room.gameId));
		}
		return room;
	}

	async function snapshot(gameId: string) {
		const [game] = await db.select().from(games).where(eq(games.id, gameId));
		const players = await db.select().from(gamePlayers).where(eq(gamePlayers.gameId, gameId));
		const active = players.filter((p) => p.roomPresence === 'active');
		return { game, players, active };
	}

	const kick = (roomName: string, target: number) =>
		post(0, `${roomName}/kick`, { targetUserId: members[target].userId });

	it('七人房同時加入與踢人，人數等於有效名單', async () => {
		const room = await createRoom(7);
		for (let round = 0; round < 5; round++) {
			// 每輪交換 7、8 號玩家，重複製造重疊。
			const [leaving, joining] = round % 2 === 0 ? [6, 7] : [7, 6];
			const responses = await Promise.all([
				kick(room.roomName, leaving),
				post(joining, 'join', { roomName: room.roomName, password: room.password })
			]);
			expect(responses.map((r) => r.status)).toEqual([200, 200]);
			const { game, active } = await snapshot(room.gameId);
			expect(active).toHaveLength(7);
			expect(game.playerCount).toBe(7);
		}
	});

	it('八人房同時踢兩人，人數為六', async () => {
		const room = await createRoom(8);
		const responses = await Promise.all([kick(room.roomName, 6), kick(room.roomName, 7)]);
		expect(responses.map((r) => r.status)).toEqual([200, 200]);
		const { game, active } = await snapshot(room.gameId);
		expect(active).toHaveLength(6);
		expect(game.playerCount).toBe(6);
	});

	it('同時重複踢同一人只扣一次人數', async () => {
		const room = await createRoom(7);
		const responses = await Promise.all([kick(room.roomName, 6), kick(room.roomName, 6)]);
		expect(responses.map((r) => r.status).sort()).toEqual([200, 404]);
		expect((await snapshot(room.gameId)).game.playerCount).toBe(6);
	});

	it('通過前置驗證後遊戲才開始，舊踢人請求不再套用', async () => {
		const room = await createRoom(6, 'playing');
		const result = await kickRoomPlayer({
			gameId: room.gameId,
			requesterId: members[0].userId,
			targetUserId: members[5].userId
		});
		expect(result).toMatchObject({ ok: false, status: 400 });
		expect((await snapshot(room.gameId)).active).toHaveLength(6);
	});

	it('選角六人踢為五人時終止，其他成員仍可取得終止狀態', async () => {
		const room = await createRoom(6, 'selecting');
		const response = await kick(room.roomName, 5);
		expect(await response.json()).toMatchObject({ gameEnded: true });
		const { game, players, active } = await snapshot(room.gameId);
		expect(game).toMatchObject({ status: 'terminated', playerCount: 5 });
		expect(game.finishedAt).toBeInstanceOf(Date);
		expect(players).toHaveLength(6);
		expect(active).toHaveLength(5);

		for (const [index, member] of members.slice(0, 6).entries()) {
			const info = await fetch(`${API_BASE}/api/room/${room.roomName}`, {
				headers: { Authorization: `Bearer ${member.token}` }
			});
			expect(info.status).toBe(index === 5 ? 403 : 200);
			if (info.ok) expect((await info.json()).game.status).toBe('terminated');
		}

		const result = await fetch(`${API_BASE}/api/room/${room.roomName}/final-result`, {
			headers: { Authorization: `Bearer ${members[1].token}` }
		});
		expect(await result.json()).toMatchObject({
			success: false,
			status: 'terminated',
			winner: null,
			xuYuanScore: null,
			players: []
		});
	});

	it.each(['kick', 'leave'])('%s 觸發重選後可交換顏色，同時搶色只有一人成功', async (kind) => {
		const room = await createRoom(7, 'selecting');
		const lock = (actor: number, color: string) =>
			post(actor, `${room.roomName}/lock-role`, { roleId, color });
		expect((await lock(1, '紅')).status).toBe(200);
		expect((await lock(2, '藍')).status).toBe(200);

		const removal =
			kind === 'kick' ? await kick(room.roomName, 6) : await post(6, `${room.roomName}/leave`);
		expect(removal.status).toBe(200);
		const { active } = await snapshot(room.gameId);
		expect(active).toHaveLength(6);
		for (const player of active) {
			expect(player).toMatchObject({ isReady: false, roleId: null, color: null, colorCode: null });
		}

		expect((await lock(2, '紅')).status).toBe(200);
		expect((await lock(1, '藍')).status).toBe(200);
		const contested = await Promise.all([lock(3, '綠'), lock(4, '綠')]);
		expect(contested.map((r) => r.status).sort()).toEqual([200, 409]);
	});

	it('舊資料中未準備玩家仍占用顏色時回傳 409 而非 500', async () => {
		const room = await createRoom(6, 'selecting');
		const { players } = await snapshot(room.gameId);
		await db.update(gamePlayers).set({ color: '紅' }).where(eq(gamePlayers.id, players[1].id));
		const actor = members.findIndex((m) => m.userId === players[2].userId);
		const response = await post(actor, `${room.roomName}/lock-role`, { roleId, color: '紅' });
		expect(response.status).toBe(409);
		expect(await response.json()).toMatchObject({ conflict: 'color' });
	});
});
