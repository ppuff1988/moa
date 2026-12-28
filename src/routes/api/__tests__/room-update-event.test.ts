import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq, inArray, sql } from 'drizzle-orm';
import { io as createSocket, type Socket } from 'socket.io-client';
import { db } from '$lib/server/db';
import { gamePlayers, games, roles, user } from '$lib/server/db/schema';
import { API_BASE, createTestRoom, createTestUser, joinTestRoom } from './helpers';

type RoomUpdate = { game: Record<string, unknown>; players: Record<string, unknown>[] };

describe('公開房間事件與建房一致性', () => {
	const members: { token: string; userId: number }[] = [];
	const gameIds: string[] = [];
	const sockets: Socket[] = [];
	let roleId: number;

	beforeAll(async () => {
		for (let i = 0; i < 2; i++) members.push(await createTestUser(`-room-update-${i}`));
		[{ id: roleId }] = await db.select().from(roles).where(eq(roles.name, '許愿'));
	});

	afterAll(async () => {
		for (const socket of sockets) socket.close();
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

	const nextUpdate = (socket: Socket) =>
		new Promise<RoomUpdate>((resolve) => socket.once('room-update', resolve));

	async function enter(actor: number, roomName: string) {
		const socket = createSocket(API_BASE, {
			auth: { token: members[actor].token },
			forceNew: true,
			transports: ['polling']
		});
		sockets.push(socket);
		const update = nextUpdate(socket);
		socket.once('connect', () => socket.emit('join-room', roomName));
		return { socket, update: await update };
	}

	it.each([
		[false, false],
		[false, true],
		[true, false],
		[true, true]
	])(
		'自動分派 %s、線上投票 %s：加入、重連與 HTTP 操作的事件格式一致且不含秘密',
		async (autoAssignRolesAndColors, onlineVotingEnabled) => {
			const settings = { autoAssignRolesAndColors, onlineVotingEnabled };
			const room = await createTestRoom(members[0].token, settings);
			gameIds.push(room.gameId);
			await joinTestRoom(members[1].token, room.roomName, room.password);
			await db
				.update(gamePlayers)
				.set({ roleId, canAction: false })
				.where(eq(gamePlayers.gameId, room.gameId));

			const updates: RoomUpdate[] = [];
			const host = await enter(0, room.roomName);
			updates.push(host.update);

			// 其他玩家加入、離線、重連時，房主收到的事件。
			let seenByHost = nextUpdate(host.socket);
			const guest = await enter(1, room.roomName);
			updates.push(guest.update, await seenByHost);
			guest.socket.close();
			seenByHost = nextUpdate(host.socket);
			await enter(1, room.roomName);
			updates.push(await seenByHost);

			// HTTP 離房走 API 路由的廣播。
			seenByHost = nextUpdate(host.socket);
			const left = await fetch(`${API_BASE}/api/room/${room.roomName}/leave`, {
				method: 'POST',
				headers: { Authorization: `Bearer ${members[1].token}` }
			});
			expect(left.status).toBe(200);
			updates.push(await seenByHost);

			for (const { game, players } of updates) {
				expect(game).toMatchObject({ roomName: room.roomName, status: 'waiting', ...settings });
				expect(game).not.toHaveProperty('roomPassword');
				expect(players.length).toBeGreaterThan(0);
				for (const player of players) {
					expect(player.roleId ?? null).toBeNull();
					expect(player).not.toHaveProperty('canAction');
				}
				expect(Object.keys(game)).toEqual(Object.keys(updates[0].game));
				expect(Object.keys(players[0])).toEqual(Object.keys(updates[0].players[0]));
			}
		}
	);

	it('房主席位寫入失敗時不留下空房，重試後只有一個有效房間', async () => {
		const hostId = members[0].userId;
		const create = () =>
			fetch(`${API_BASE}/api/room/create`, {
				method: 'POST',
				headers: {
					Authorization: `Bearer ${members[0].token}`,
					'Content-Type': 'application/json'
				},
				body: JSON.stringify({ password: 'room123' })
			});
		const hosted = async () =>
			(await db.select().from(games).where(eq(games.hostId, hostId))).map((game) => game.id);
		const before = await hosted();

		// 觸發器只針對這位測試使用者，不影響平行執行的其他測試。
		await db.execute(sql`
			CREATE FUNCTION test_reject_host() RETURNS trigger LANGUAGE plpgsql
			AS $$ BEGIN RAISE EXCEPTION '測試：席位寫入失敗'; END $$`);
		try {
			await db.execute(
				sql.raw(`
				CREATE TRIGGER test_reject_host BEFORE INSERT ON game_players
				FOR EACH ROW WHEN (NEW.user_id = ${Number(hostId)}) EXECUTE FUNCTION test_reject_host()`)
			);
			expect((await create()).ok).toBe(false);
			expect(await hosted()).toEqual(before);
		} finally {
			await db.execute(sql`DROP FUNCTION test_reject_host() CASCADE`);
		}

		const response = await create();
		expect(response.status).toBe(201);
		const { gameId, player } = await response.json();
		gameIds.push(gameId);
		expect(player).toMatchObject({ userId: hostId, isHost: true });
		expect((await hosted()).filter((id) => !before.includes(id))).toEqual([gameId]);
		const [game] = await db.select().from(games).where(eq(games.id, gameId));
		expect(game.playerCount).toBe(1);
	});
});
