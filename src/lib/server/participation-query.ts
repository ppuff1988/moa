import { sql, type SQL } from 'drizzle-orm';
import { XUYUAN_WIN_SCORE } from './game-identification-helpers';

/**
 * 有效完賽與勝負的唯一定義，供個人戰績與排行榜共用，接在 `WITH` 之後使用：
 * - 只計入已完成且有分數的遊戲；0 分是有效分數，沒有分數的舊紀錄不計入。
 * - 同一場同一帳號只算一次，即使舊資料有重複的成員紀錄。
 * - 賽後離開房間不影響紀錄。
 *
 * `filter` 限制要統計的帳號，可使用 `gp`（game_players）與 `u`（users）。
 */
export function participationsCte(filter: SQL): SQL {
	return sql`
		eligible_roles AS (
			SELECT id, name, camp FROM roles
			WHERE camp IN ('good', 'bad')
			AND lower(trim(name)) NOT IN ('test', 'undefined', 'null', '')
		), participations AS (
			SELECT DISTINCT ON (gp.game_id, gp.user_id)
				gp.game_id, gp.user_id, u.nickname, r.id AS role_id, r.name AS role_name, r.camp,
				g.total_score, g.finished_at,
				((r.camp = 'good' AND g.total_score >= ${XUYUAN_WIN_SCORE})
				OR (r.camp = 'bad' AND g.total_score < ${XUYUAN_WIN_SCORE})) AS won
			FROM game_players gp
			JOIN games g ON g.id = gp.game_id
			JOIN users u ON u.id = gp.user_id
			JOIN eligible_roles r ON r.id = gp.role_id
			WHERE g.status = 'finished' AND g.total_score IS NOT NULL AND ${filter}
			ORDER BY gp.game_id, gp.user_id, gp.id DESC
		)`;
}
