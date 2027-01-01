import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { privateHeaders } from '$lib/server/game-discussion';
import { getGameReview, isGameId } from '$lib/server/game-history';

/** 單場回顧：結算結果，以及本人當時的行動與私人筆記 */
export const GET: RequestHandler = async ({ locals, params }) => {
	if (!locals.user) {
		return json({ message: '未授權' }, { status: 401 });
	}

	try {
		const review = isGameId(params.id) ? await getGameReview(locals.user.id, params.id) : null;
		if (!review) {
			return json({ message: '找不到這場對局' }, { status: 404, headers: privateHeaders });
		}
		return json(review, { headers: privateHeaders });
	} catch (error) {
		console.error('獲取對局內容失敗:', error);
		return json({ message: '獲取對局紀錄失敗' }, { status: 500 });
	}
};
