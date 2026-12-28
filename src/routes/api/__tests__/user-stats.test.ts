import type { RequestEvent } from '@sveltejs/kit';
import { sql } from 'drizzle-orm';
import { describe, expect, it, vi } from 'vitest';
import { db } from '$lib/server/db';
import { buildLeaderboardQuery } from '$lib/server/leaderboard-query';
import { GET } from '../user/stats/+server';

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** 暫時資料表只在這個交易的連線內取代正式資料表，不會寫入應用程式的資料。 */
async function withFixture(run: (tx: Tx) => Promise<void>) {
	await db.transaction(async (tx) => {
		await tx.execute(
			sql.raw(`
			CREATE TEMP TABLE users (id integer, nickname text, is_test boolean DEFAULT false) ON COMMIT DROP;
			CREATE TEMP TABLE roles (id integer, name text, camp text) ON COMMIT DROP;
			CREATE TEMP TABLE games (id text, status text, total_score integer, finished_at timestamp) ON COMMIT DROP;
			CREATE TEMP TABLE game_players (id serial, game_id text, user_id integer, role_id integer) ON COMMIT DROP;
			INSERT INTO users VALUES (1, '青禾', false), (2, '測試玩家', true);
			INSERT INTO roles VALUES (1, '許愿', 'good'), (2, '老朝奉', 'bad'), (3, 'test', 'good');
		`)
		);
		await run(tx);
	});
}

async function readStats(tx: Tx, userId: number) {
	const execute = vi
		.spyOn(db, 'execute')
		.mockImplementation(((query: never) => tx.execute(query)) as never);
	try {
		const response = await (GET as (event: Partial<RequestEvent>) => Promise<Response>)({
			locals: { user: { id: userId }, session: null } as unknown as App.Locals
		});
		expect(response.status).toBe(200);
		return { stats: await response.json(), rows: await execute.mock.results[0].value };
	} finally {
		execute.mockRestore();
	}
}

describe('個人戰績', () => {
	it('缺少分數的紀錄不計入、0 分照常計入、重複資料只算一次，勝場與排行榜相同', async () => {
		await withFixture(async (tx) => {
			await tx.execute(
				sql.raw(`
				INSERT INTO games VALUES
					('zero', 'finished', 0, '2026-09-01'), ('six', 'finished', 6, '2026-09-02 12:30:00'),
					('no-score', 'finished', NULL, '2026-09-03'), ('playing', 'playing', 6, NULL),
					('terminated', 'terminated', 0, '2026-09-04'), ('invalid-role', 'finished', 6, '2026-09-05');
				INSERT INTO game_players (game_id, user_id, role_id) VALUES
					('zero', 1, 2), ('six', 1, 1), ('six', 1, 1), ('no-score', 1, 2),
					('playing', 1, 1), ('terminated', 1, 2), ('invalid-role', 1, 3),
					('six', 2, 1);
			`)
			);

			const { stats } = await readStats(tx, 1);

			expect(stats).toEqual({
				totalGames: 2,
				totalWins: 2,
				winRate: 100,
				xuYuanWins: 1,
				laoChaoFengWins: 1,
				roleStats: [
					{ name: '許愿', count: 1 },
					{ name: '老朝奉', count: 1 }
				],
				recentGames: [
					{
						gameId: 'six',
						roleName: '許愿',
						camp: '許愿陣營',
						result: '勝利',
						score: 6,
						finishedAt: '2026-09-02T12:30:00.000Z'
					},
					{
						gameId: 'zero',
						roleName: '老朝奉',
						camp: '老朝奉陣營',
						result: '勝利',
						score: 0,
						finishedAt: '2026-09-01T00:00:00.000Z'
					}
				]
			});

			const [leaderboard] = await tx.execute(buildLeaderboardQuery({ roleId: null }));
			expect(leaderboard.entries).toEqual([
				expect.objectContaining({ nickname: '青禾', games: 2, wins: 2 })
			]);
			// 測試帳號不進排行榜，但仍看得到自己的戰績
			expect((await readStats(tx, 2)).stats).toMatchObject({ totalGames: 1, totalWins: 1 });
		});
	});

	it('大量歷史仍正確彙總，且資料庫只回傳一列與最近五場', async () => {
		await withFixture(async (tx) => {
			await tx.execute(
				sql.raw(`
				INSERT INTO games SELECT 'game' || n, 'finished', CASE WHEN n % 4 = 0 THEN 6 ELSE 5 END,
					'2026-01-01'::timestamp + n * interval '1 minute' FROM generate_series(1, 2000) n;
				INSERT INTO game_players (game_id, user_id, role_id)
					SELECT 'game' || n, 1, 1 FROM generate_series(1, 2000) n;
			`)
			);

			const { stats, rows } = await readStats(tx, 1);

			expect(stats).toMatchObject({ totalGames: 2000, totalWins: 500, winRate: 25 });
			expect(stats.recentGames.map(({ gameId }: { gameId: string }) => gameId)).toEqual([
				'game2000',
				'game1999',
				'game1998',
				'game1997',
				'game1996'
			]);
			expect(rows).toHaveLength(1);
			expect(rows[0].recentGames).toHaveLength(5);
		});
	});

	it('沒有紀錄時回傳 0 與空清單', async () => {
		await withFixture(async (tx) => {
			expect((await readStats(tx, 1)).stats).toEqual({
				totalGames: 0,
				totalWins: 0,
				winRate: 0,
				xuYuanWins: 0,
				laoChaoFengWins: 0,
				roleStats: [],
				recentGames: []
			});
		});
	});
});
