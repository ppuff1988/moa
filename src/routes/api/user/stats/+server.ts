import { json, type RequestHandler } from '@sveltejs/kit';
import { db } from '$lib/server/db';
import { buildUserStatsQuery, type UserStatsRow } from '$lib/server/user-stats-query';

export const GET: RequestHandler = async ({ locals }) => {
	if (!locals.user) {
		return json({ message: '未授權' }, { status: 401 });
	}

	try {
		const [stats] = (await db.execute(
			buildUserStatsQuery(locals.user.id)
		)) as unknown as UserStatsRow[];
		const totalWins = stats.xuYuanWins + stats.laoChaoFengWins;

		return json({
			totalGames: stats.totalGames,
			totalWins,
			winRate: stats.totalGames > 0 ? Math.round((totalWins / stats.totalGames) * 100) : 0,
			xuYuanWins: stats.xuYuanWins,
			laoChaoFengWins: stats.laoChaoFengWins,
			roleStats: stats.roleStats,
			recentGames: stats.recentGames.map(({ camp, won, ...game }) => ({
				...game,
				camp: camp === 'good' ? '許愿陣營' : '老朝奉陣營',
				result: won ? '勝利' : '失敗'
			}))
		});
	} catch (error) {
		console.error('獲取用戶統計失敗:', error);
		return json({ message: '獲取統計資料失敗' }, { status: 500 });
	}
};
