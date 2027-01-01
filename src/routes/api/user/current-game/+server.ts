import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getCurrentGame } from '$lib/server/current-game';

export const GET: RequestHandler = async ({ locals }) => {
	if (!locals.user) {
		return json({ message: '未授權' }, { status: 401 });
	}

	try {
		const game = await getCurrentGame(locals.user.id);
		return json(game ? { hasGame: true, game } : { hasGame: false });
	} catch (error) {
		console.error('獲取當前遊戲失敗:', error);
		return json({ message: '獲取遊戲資料失敗' }, { status: 500 });
	}
};
