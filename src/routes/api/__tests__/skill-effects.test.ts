import { db } from '$lib/server/db';
import { gameArtifacts, gamePlayers, gameRounds, games, roles, user } from '$lib/server/db/schema';
import { and, eq, inArray } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { API_BASE, createTestRoom, createTestUser, joinTestRoom } from './helpers';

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

const ARTIFACTS = [
	{ animal: '鼠', isGenuine: true },
	{ animal: '牛', isGenuine: false },
	{ animal: '虎', isGenuine: true },
	{ animal: '兔', isGenuine: false }
];

/** 技能使用後，對自己與其他玩家的實際影響 */
describe('技能效果', () => {
	const users: Array<{ token: string; userId: number }> = [];
	const playerIds = new Map<Role, number>();
	let gameId: string;
	let roomName: string;

	const tokenOf = (role: Role) => users[ROLES.indexOf(role)].token;

	async function call(role: Role, path: string, body: Record<string, unknown> = {}) {
		const response = await fetch(`${API_BASE}/api/room/${roomName}/${path}`, {
			method: 'POST',
			headers: {
				Authorization: `Bearer ${tokenOf(role)}`,
				'Content-Type': 'application/json'
			},
			body: JSON.stringify(body)
		});
		return { status: response.status, body: await response.json() };
	}

	const identify = (role: Role, animal: string) =>
		call(role, 'identify-artifact', { artifactName: `${animal}首` });
	const attack = (target: Role) =>
		call('藥不然', 'attack-player', { targetPlayerId: playerIds.get(target) });
	const passTo = (from: Role, to: Role) =>
		call(from, 'next-player', { nextPlayerId: playerIds.get(to) });

	/** 開始一輪，acted 依實際行動順序排列，最後一位是目前行動的玩家 */
	async function startRound(round: number, ...acted: Role[]) {
		await db.insert(gameRounds).values({
			gameId,
			round,
			phase: 'action',
			actionOrder: acted.map((role) => playerIds.get(role)!).reverse()
		});
		await db
			.insert(gameArtifacts)
			.values(ARTIFACTS.map((artifact) => ({ ...artifact, gameId, round })));
	}

	beforeAll(async () => {
		for (const index of ROLES.keys()) users.push(await createTestUser(`-effect-${index}`));
	});

	beforeEach(async () => {
		const room = await createTestRoom(users[0].token);
		({ gameId, roomName } = room);
		for (const { token } of users.slice(1)) await joinTestRoom(token, roomName, room.password);

		const roleIds = new Map((await db.select().from(roles)).map((role) => [role.name, role.id]));
		for (const [index, role] of ROLES.entries()) {
			const [player] = await db
				.update(gamePlayers)
				.set({ roleId: roleIds.get(role) })
				.where(and(eq(gamePlayers.gameId, gameId), eq(gamePlayers.userId, users[index].userId)))
				.returning();
			playerIds.set(role, player.id);
		}
		await db.update(games).set({ status: 'playing' }).where(eq(games.id, gameId));

		return async () => {
			await db.delete(games).where(eq(games.id, gameId));
		};
	});

	afterAll(async () => {
		await db.delete(user).where(
			inArray(
				user.id,
				users.map(({ userId }) => userId)
			)
		);
	});

	it('老朝奉交換後，只有會受影響的好人看到相反結果', async () => {
		await startRound(1, '老朝奉');
		// 自己先鑑定，不受交換影響
		expect((await identify('老朝奉', '鼠')).body.result.isGenuine).toBe(true);
		expect((await call('老朝奉', 'swap-artifacts')).status).toBe(200);
		// 每輪只能交換一次，否則會換回原本的真偽
		expect((await call('老朝奉', 'swap-artifacts')).status).toBe(400);

		const expected: Array<[Role, boolean]> = [
			['許愿', false],
			['黃煙煙', false],
			['木戶加奈', false],
			['姬云浮', true],
			['藥不然', true],
			['鄭國渠', true]
		];
		let previous: Role = '老朝奉';
		for (const [role, isGenuine] of expected) {
			expect((await passTo(previous, role)).status).toBe(200);
			const { status, body } = await identify(role, '鼠');
			expect(status, role).toBe(200);
			expect(body.result.isGenuine, role).toBe(isGenuine);
			previous = role;
		}
	});

	it('交換只影響當輪的獸首', async () => {
		await startRound(1, '老朝奉');
		await call('老朝奉', 'swap-artifacts');
		await db.update(gameRounds).set({ phase: 'result' }).where(eq(gameRounds.gameId, gameId));
		await startRound(2, '許愿');

		expect((await identify('許愿', '鼠')).body.result.isGenuine).toBe(true);
		expect((await identify('許愿', '牛')).body.result.isGenuine).toBe(false);
	});

	it('鄭國渠封鎖後，其他人無法鑑定該獸首，也不能改選來換回次數', async () => {
		await startRound(1, '鄭國渠');
		const artifacts = await db.select().from(gameArtifacts).where(eq(gameArtifacts.gameId, gameId));
		const idOf = (animal: string) => artifacts.find((a) => a.animal === animal)!.id;
		expect((await call('鄭國渠', 'block-artifact', { artifactId: idOf('虎') })).status).toBe(200);
		expect((await call('鄭國渠', 'block-artifact', { artifactId: idOf('兔') })).status).toBe(400);

		await passTo('鄭國渠', '姬云浮');
		const blocked = await identify('姬云浮', '虎');
		expect(blocked.status).toBe(403);
		expect(blocked.body).toMatchObject({ blocked: true, actionRecorded: true });
		expect(blocked.body).not.toHaveProperty('result');
		expect((await identify('姬云浮', '鼠')).status).toBe(400);

		await passTo('姬云浮', '許愿');
		expect((await identify('許愿', '鼠')).status).toBe(200);
	});

	it('攻擊尚未行動的玩家：當輪無法行動，下一輪恢復', async () => {
		await startRound(1, '藥不然');
		expect((await attack('老朝奉')).status).toBe(200);
		expect((await attack('鄭國渠')).status).toBe(400);

		await passTo('藥不然', '老朝奉');
		expect((await identify('老朝奉', '鼠')).status).toBe(403);
		expect((await call('老朝奉', 'swap-artifacts')).status).toBe(403);
		const artifacts = await db.select().from(gameArtifacts).where(eq(gameArtifacts.gameId, gameId));
		expect(artifacts.every((artifact) => !artifact.isSwapped)).toBe(true);
		// 被攻擊仍可指派下一位
		expect((await passTo('老朝奉', '許愿')).status).toBe(200);

		await db.update(gameRounds).set({ phase: 'result' }).where(eq(gameRounds.gameId, gameId));
		await startRound(2, '老朝奉');
		expect((await identify('老朝奉', '鼠')).status).toBe(200);
		expect((await call('老朝奉', 'swap-artifacts')).status).toBe(200);
	});

	it('攻擊已行動的玩家：下一輪才無法行動，再下一輪恢復', async () => {
		await startRound(1, '鄭國渠', '藥不然');
		expect((await attack('鄭國渠')).body.attackedRound).toBe(2);

		for (const [round, status] of [
			[2, 403],
			[3, 200]
		]) {
			await db.update(gameRounds).set({ phase: 'result' }).where(eq(gameRounds.gameId, gameId));
			await startRound(round, '鄭國渠');
			expect((await identify('鄭國渠', '鼠')).status, `第 ${round} 輪`).toBe(status);
			expect((await passTo('鄭國渠', '許愿')).status).toBe(200);
		}
	});

	it('攻擊方震時，方震與許愿都無法行動', async () => {
		await startRound(1, '藥不然');
		await attack('方震');

		await passTo('藥不然', '方震');
		const target = { targetPlayerId: playerIds.get('老朝奉') };
		const fangZhen = await call('方震', 'identify-player', target);
		expect(fangZhen.status).toBe(403);
		expect(fangZhen.body).not.toHaveProperty('result');

		await passTo('方震', '許愿');
		expect((await identify('許愿', '鼠')).status).toBe(403);
	});

	it('姬云浮被攻擊後，往後每一輪都無法鑑定', async () => {
		await startRound(1, '藥不然');
		const { body: attacked } = await attack('姬云浮');
		// 回應與其他目標相同，不能讓藥不然看出目標是姬云浮
		expect(attacked).toEqual({
			success: true,
			message: expect.stringMatching(/^成功攻擊 /),
			targetPlayerId: playerIds.get('姬云浮'),
			targetPlayerNickname: expect.any(String),
			attackedRound: 1
		});
		await passTo('藥不然', '姬云浮');
		expect((await identify('姬云浮', '鼠')).status).toBe(403);
		await passTo('姬云浮', '許愿');

		for (const round of [2, 3]) {
			await db.update(gameRounds).set({ phase: 'result' }).where(eq(gameRounds.gameId, gameId));
			await startRound(round, '姬云浮');
			expect((await identify('姬云浮', '鼠')).status, `第 ${round} 輪`).toBe(403);
			await passTo('姬云浮', '許愿');
		}
	});

	it('黃煙煙與木戶加奈只在自己的那一輪無法鑑定', async () => {
		for (const role of ['黃煙煙', '木戶加奈'] as const) {
			await db
				.update(gamePlayers)
				.set({ blockedRound: 2 })
				.where(eq(gamePlayers.id, playerIds.get(role)!));
		}
		for (const [round, status] of [
			[1, 200],
			[2, 403],
			[3, 200]
		]) {
			await db.update(gameRounds).set({ phase: 'result' }).where(eq(gameRounds.gameId, gameId));
			await startRound(round, '黃煙煙');
			expect((await identify('黃煙煙', '鼠')).status, `黃煙煙第 ${round} 輪`).toBe(status);
			await passTo('黃煙煙', '木戶加奈');
			expect((await identify('木戶加奈', '鼠')).status, `木戶加奈第 ${round} 輪`).toBe(status);
		}
	});

	it('方震鑑定玩家時得到真正的陣營，每輪一次', async () => {
		await startRound(1, '方震');
		const result = await call('方震', 'identify-player', {
			targetPlayerId: playerIds.get('藥不然')
		});
		expect(result.status).toBe(200);
		expect(result.body.result.camp).toBe('bad');
		expect(result.body.result).not.toHaveProperty('roleName');
		expect(
			(await call('方震', 'identify-player', { targetPlayerId: playerIds.get('許愿') })).status
		).toBe(400);
	});
});
