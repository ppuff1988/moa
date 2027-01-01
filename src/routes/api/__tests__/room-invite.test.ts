import { db } from '$lib/server/db';
import { gamePlayers, games, user } from '$lib/server/db/schema';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { API_BASE, createTestRoom, createTestUser, joinTestRoom } from './helpers';

describe('邀請連結 API', () => {
	const users: { token: string; userId: number }[] = [];
	let room: Awaited<ReturnType<typeof createTestRoom>>;

	const send = async (path: string, who: number | null, body?: unknown) => {
		const response = await fetch(`${API_BASE}/api/room/${path}`, {
			method: 'POST',
			headers: {
				...(who === null ? {} : { Authorization: `Bearer ${users[who].token}` }),
				'Content-Type': 'application/json'
			},
			body: JSON.stringify(body ?? {})
		});
		return { status: response.status, data: await response.json(), headers: response.headers };
	};
	const invite = (who: number | null) => send(`${room.roomName}/invite`, who);
	const join = (who: number | null, code: unknown) => send('join-by-invite', who, { code });
	const setRoom = (values: Partial<typeof games.$inferInsert>) =>
		db.update(games).set(values).where(eq(games.id, room.gameId));
	const clearRooms = async () => {
		const ids = (
			await db
				.select({ id: games.id })
				.from(games)
				.where(
					inArray(
						games.hostId,
						users.map(({ userId }) => userId)
					)
				)
		).map(({ id }) => id);
		if (ids.length === 0) return;
		await db.delete(gamePlayers).where(inArray(gamePlayers.gameId, ids));
		await db.delete(games).where(inArray(games.id, ids));
	};

	beforeAll(async () => {
		for (let index = 0; index < 4; index++) {
			const { token, userId } = await createTestUser(`-invite-${index}`);
			users.push({ token, userId });
		}
	});

	beforeEach(async () => {
		await clearRooms();
		room = await createTestRoom(users[0].token);
	});

	afterAll(async () => {
		await clearRooms();
		await db.delete(user).where(
			inArray(
				user.id,
				users.map(({ userId }) => userId)
			)
		);
	});

	it('邀請頁的網址不會成為下一頁的來源網址', async () => {
		const response = await fetch(`${API_BASE}/join/Ab12Cd34Ef56`);
		expect(response.headers.get('referrer-policy')).toBe('strict-origin');
	});

	it('房內每個人拿到同一組代碼，房外與未登入的人拿不到', async () => {
		await joinTestRoom(users[1].token, room.roomName, room.password);
		const results = await Promise.all([invite(0), invite(1), invite(0)]);
		const codes = new Set(results.map(({ data }) => data.code));
		expect(codes.size).toBe(1);
		expect([...codes][0]).toMatch(/^[0-9A-Za-z]{12}$/);
		expect(results[0].headers.get('cache-control')).toBe('private, no-store');

		expect((await invite(2)).status).toBe(403);
		expect((await invite(null)).status).toBe(401);
	});

	it('免密碼加入；重複開啟連結不會出錯，也不增加人數', async () => {
		const { code } = (await invite(0)).data;
		expect(await join(1, code)).toMatchObject({
			status: 200,
			data: { roomName: room.roomName, status: 'waiting', joined: true }
		});
		expect(await join(1, code)).toMatchObject({ status: 200, data: { joined: false } });
		const [game] = await db.select().from(games).where(eq(games.id, room.gameId));
		expect(game.playerCount).toBe(2);
	});

	it('需要登入，且不接受猜測的代碼', async () => {
		const { code } = (await invite(0)).data;
		expect((await join(null, code)).status).toBe(401);
		for (const wrong of ['k7Qm2xVdP4sT', room.roomName, '', null, 123, { code }]) {
			expect(await join(1, wrong)).toMatchObject({ status: 404, data: { reason: 'invalid' } });
		}
	});

	it('踢出玩家後舊連結失效，新連結可以使用', async () => {
		const { code } = (await invite(0)).data;
		await join(1, code);
		const kicked = await send(`${room.roomName}/kick`, 0, { targetUserId: users[1].userId });
		expect(kicked.status).toBe(200);

		expect(await join(1, code)).toMatchObject({ status: 404, data: { reason: 'invalid' } });
		const next = (await invite(0)).data.code;
		expect(next).not.toBe(code);
		expect((await join(2, next)).status).toBe(200);
	});

	it('踢人尚未提交時要求代碼，被踢的玩家拿不到換新後的代碼', async () => {
		await joinTestRoom(users[1].token, room.roomName, room.password);
		let pending: ReturnType<typeof invite> | undefined;
		await db.transaction(async (tx) => {
			await tx.select().from(games).where(eq(games.id, room.gameId)).for('update');
			await tx
				.delete(gamePlayers)
				.where(and(eq(gamePlayers.gameId, room.gameId), eq(gamePlayers.userId, users[1].userId)));
			await tx.update(games).set({ inviteCode: null }).where(eq(games.id, room.gameId));
			pending = invite(1);
			// 等到要求通過交易外的資格檢查，並停在 games 的列鎖
			await expect
				.poll(
					async () =>
						(
							await db.execute(
								sql`SELECT 1 FROM pg_stat_activity
									WHERE datname = current_database() AND wait_event_type = 'Lock'`
							)
						).length,
					{ timeout: 5000 }
				)
				.toBeGreaterThan(0);
		});

		expect((await pending!).status).toBe(403);
		const [game] = await db.select().from(games).where(eq(games.id, room.gameId));
		expect(game.inviteCode).toBeNull();
	});

	it('客滿、已開始、已結束時說明原因', async () => {
		const { code } = (await invite(0)).data;
		await setRoom({ playerCount: 8 });
		expect(await join(1, code)).toMatchObject({ status: 409, data: { reason: 'full' } });
		await setRoom({ playerCount: 1, status: 'playing' });
		expect(await join(1, code)).toMatchObject({ status: 409, data: { reason: 'started' } });
		expect((await invite(0)).status).toBe(400);
		await setRoom({ status: 'finished' });
		expect(await join(1, code)).toMatchObject({ status: 404, data: { reason: 'invalid' } });
	});

	it('還在另一個房間時不加入，離開後才可以', async () => {
		const { code } = (await invite(0)).data;
		const other = await createTestRoom(users[1].token);
		expect(await join(1, code)).toMatchObject({
			status: 409,
			data: { reason: 'otherRoom', currentRoom: { roomName: other.roomName, status: 'waiting' } }
		});
		await send(`${other.roomName}/leave`, 1);
		expect(await join(1, code)).toMatchObject({ status: 200, data: { joined: true } });
	});

	it('房間資料不回傳邀請代碼；邀請頁顯示房主與房號，失效時不顯示', async () => {
		const { code } = (await invite(0)).data;
		const info = await fetch(`${API_BASE}/api/room/${room.roomName}`, {
			headers: { Authorization: `Bearer ${users[0].token}` }
		});
		expect(await info.text()).not.toContain(code);

		const valid = await (await fetch(`${API_BASE}/join/${code}`)).text();
		expect(valid).toContain(room.roomName);
		expect(valid).toContain('的房間邀請你加入');
		const invalid = await (await fetch(`${API_BASE}/join/k7Qm2xVdP4sT`)).text();
		expect(invalid).toContain('邀請連結已失效');
	});

	it('從邀請連結註冊，驗證信箱後前往邀請連結', async () => {
		const { code } = (await invite(0)).data;
		const verificationToken = `invite-${code}`;
		await db
			.update(user)
			.set({
				emailVerified: false,
				emailVerificationToken: verificationToken,
				emailVerificationTokenExpiresAt: new Date(Date.now() + 60_000)
			})
			.where(eq(user.id, users[3].userId));
		const query = new URLSearchParams({ token: verificationToken, redirectTo: `/join/${code}` });
		const page = await (await fetch(`${API_BASE}/api/auth/verify-email?${query}`)).text();
		expect(page).toContain(`window.location.href = "/join/${code}"`);
		expect(page).toContain('進入房間');
	});
});
