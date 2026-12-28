import { sql } from 'drizzle-orm';
import { participationsCte } from './participation-query';

export const RECENT_GAMES_LIMIT = 5;

export interface UserStatsRow {
	totalGames: number;
	xuYuanWins: number;
	laoChaoFengWins: number;
	roleStats: { name: string; count: number }[];
	recentGames: {
		gameId: string;
		roleName: string;
		camp: 'good' | 'bad';
		won: boolean;
		score: number;
		finishedAt: string | null;
	}[];
}

/** 彙總一個帳號的戰績，固定回傳一列；完整歷史只在資料庫內統計，不傳回應用程式。 */
export function buildUserStatsQuery(userId: number) {
	return sql`
		WITH ${participationsCte(sql`gp.user_id = ${userId}`)}
		SELECT
			count(*)::int AS "totalGames",
			count(*) FILTER (WHERE won AND camp = 'good')::int AS "xuYuanWins",
			count(*) FILTER (WHERE won AND camp = 'bad')::int AS "laoChaoFengWins",
			coalesce((SELECT json_agg(json_build_object('name', role.role_name, 'count', role.games)
				ORDER BY role.games DESC, role.role_id) FROM (
				SELECT role_id, role_name, count(*)::int AS games
				FROM participations GROUP BY role_id, role_name
			) role), '[]'::json) AS "roleStats",
			coalesce((SELECT json_agg(json_build_object(
				'gameId', recent.game_id, 'roleName', recent.role_name, 'camp', recent.camp,
				'won', recent.won, 'score', recent.total_score,
				'finishedAt', to_char(recent.finished_at, 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
			) ORDER BY recent.finished_at DESC NULLS LAST, recent.game_id) FROM (
				SELECT * FROM participations
				ORDER BY finished_at DESC NULLS LAST, game_id
				LIMIT ${RECENT_GAMES_LIMIT}
			) recent), '[]'::json) AS "recentGames"
		FROM participations
	`;
}
