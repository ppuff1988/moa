import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq, inArray } from 'drizzle-orm';
import { io as createSocket, type Socket } from 'socket.io-client';
import { db } from '$lib/server/db';
import {
	gameArtifacts,
	gamePlayers,
	gameRounds,
	games,
	identificationVotes,
	roles,
	user
} from '$lib/server/db/schema';
import { API_BASE, createTestRoom, createTestUser, joinTestRoom } from './helpers';

const ROLES = ['許愿', '黃煙煙', '方震', '木戶加奈', '老朝奉', '藥不然'];
type Result = Record<string, unknown> & {
	identificationResults: {
		laoChaoFeng: Record<string, unknown>;
		xuYuan: Record<string, unknown>;
	} | null;
};

describe('結算結果一致性', () => {
	const members: { token: string; userId: number }[] = [];
	const gameIds: string[] = [];

	beforeAll(async () => {
		for (let i = 0; i < 6; i++) members.push(await createTestUser(`-final-${i}`));
	});

	afterAll(async () => {
		if (gameIds.length) {
			for (const table of [identificationVotes, gameRounds, gameArtifacts, gamePlayers]) {
				await db.delete(table).where(inArray(table.gameId, gameIds));
			}
			await db.delete(games).where(inArray(games.id, gameIds));
		}
		await db.delete(user).where(
			inArray(
				user.id,
				members.map((m) => m.userId)
			)
		);
	});

	const request = (actor: number, roomName: string, path: string, method = 'GET') =>
		fetch(`${API_BASE}/api/room/${roomName}/${path}`, {
			method,
			headers: { Authorization: `Bearer ${members[actor].token}` }
		});

	/** 建立第三輪待結算的六人局；members[i] 扮演 ROLES[i]。 */
	async function createSettlingGame(genuineCount: number) {
		const room = await createTestRoom(members[0].token);
		gameIds.push(room.gameId);
		for (const member of members.slice(1)) {
			await joinTestRoom(member.token, room.roomName, room.password);
		}
		const allRoles = await db.select().from(roles);
		const ids: number[] = [];
		for (const [index, name] of ROLES.entries()) {
			const [player] = await db
				.update(gamePlayers)
				.set({ roleId: allRoles.find((r) => r.name === name)!.id })
				.where(eq(gamePlayers.id, await playerId(room.gameId, members[index].userId)))
				.returning();
			ids.push(player.id);
		}
		await db.update(games).set({ status: 'playing' }).where(eq(games.id, room.gameId));
		await db.insert(gameRounds).values({ gameId: room.gameId, round: 3, phase: 'result' });
		await db.insert(gameArtifacts).values(
			['鼠', '牛', '虎', '兔', '龍', '蛇'].map((animal, index) => ({
				gameId: room.gameId,
				round: Math.floor(index / 2) + 1,
				animal,
				isGenuine: index < genuineCount,
				voteRank: (index % 2) + 1
			}))
		);
		return { ...room, ids };
	}

	async function playerId(gameId: string, userId: number) {
		const players = await db.select().from(gamePlayers).where(eq(gamePlayers.gameId, gameId));
		return players.find((p) => p.userId === userId)!.id;
	}

	async function listen(roomName: string): Promise<{ socket: Socket; finished: Promise<Result> }> {
		const socket = createSocket(API_BASE, {
			auth: { token: members[0].token },
			forceNew: true,
			transports: ['polling']
		});
		const finished = new Promise<Result>((resolve) => socket.once('game-finished', resolve));
		await new Promise<void>((resolve, reject) => {
			socket.once('connect_error', reject);
			socket.once('room-update', () => resolve());
			socket.once('connect', () => socket.emit('join-room', roomName));
		});
		return { socket, finished };
	}

	async function publish(genuineCount: number, votes: (ids: number[]) => number[]) {
		const game = await createSettlingGame(genuineCount);
		expect((await request(0, game.roomName, 'calculate-settlement', 'POST')).status).toBe(200);
		await db.insert(identificationVotes).values(
			votes(game.ids).map((target, index) => ({
				gameId: game.gameId,
				playerId: game.ids[index],
				votedLaoChaoFeng: index < 4 ? target : null,
				votedXuYuan: index === 4 ? target : null,
				votedFangZhen: index === 5 ? target : null
			}))
		);
		const { socket, finished } = await listen(game.roomName);
		try {
			expect((await request(0, game.roomName, 'publish-identification', 'POST')).status).toBe(200);
			return { ...game, live: await finished };
		} finally {
			socket.close();
		}
	}

	it('賽後一般成員與被指認角色離房，重載結果仍與公布時相同', async () => {
		// 老朝奉得兩票，另兩位許愿陣營玩家各投他人，未達四人過半的三票。
		const game = await publish(2, (ids) => [ids[4], ids[4], ids[1], ids[2], ids[1], ids[0]]);
		expect(game.live.identificationResults!.laoChaoFeng).toMatchObject({
			success: false,
			votes: 2,
			required: 3
		});
		const reload = async () => (await request(0, game.roomName, 'final-result')).json();
		expect(await reload()).toEqual({ success: true, status: 'finished', ...game.live });

		for (const leaving of [3, 4]) {
			expect((await request(leaving, game.roomName, 'leave', 'POST')).status).toBe(200);
			expect(await reload()).toEqual({ success: true, status: 'finished', ...game.live });
			expect((await request(leaving, game.roomName, 'final-result')).status).toBe(403);
		}
	});

	it('六件全真直接獲勝沒有鑑人明細', async () => {
		const game = await createSettlingGame(6);
		const { socket, finished } = await listen(game.roomName);
		try {
			await request(0, game.roomName, 'calculate-settlement', 'POST');
			const live = await finished;
			expect(live).toMatchObject({
				winner: '許愿陣營',
				xuYuanScore: 6,
				needIdentification: false,
				identificationResults: null
			});
			const reloaded = await (await request(1, game.roomName, 'final-result')).json();
			expect(reloaded).toEqual({ success: true, status: 'finished', ...live });
		} finally {
			socket.close();
		}
	});

	it('鑑人加分後剛好六分仍保留明細', async () => {
		// 三件真品，老朝奉與藥不然都指認錯誤，加三分。
		const game = await publish(3, (ids) => [ids[5], ids[5], ids[1], ids[2], ids[1], ids[0]]);
		expect(game.live).toMatchObject({ xuYuanScore: 6, needIdentification: true });
		expect(game.live.identificationResults).not.toBeNull();
		const reloaded = await (await request(1, game.roomName, 'final-result')).json();
		expect(reloaded).toEqual({ success: true, status: 'finished', ...game.live });
	});

	it('正常完賽得零分仍由老朝奉陣營獲勝', async () => {
		// 老朝奉與藥不然都指認正確，許愿陣營指認錯誤。
		const game = await publish(0, (ids) => [ids[5], ids[5], ids[5], ids[5], ids[0], ids[2]]);
		expect(game.live).toMatchObject({ xuYuanScore: 0, winner: '老朝奉陣營' });
		const reloaded = await (await request(1, game.roomName, 'final-result')).json();
		expect(reloaded).toMatchObject({ success: true, xuYuanScore: 0, winner: '老朝奉陣營' });
	});
});
