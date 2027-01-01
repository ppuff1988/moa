import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { privateHeaders } from '$lib/server/game-discussion';
import { isGameId, listGameHistory } from '$lib/server/game-history';

/** 本人打完的對局，由新到舊分頁 */
export const GET: RequestHandler = async ({ locals, url }) => {
	if (!locals.user) {
		return json({ message: '未授權' }, { status: 401 });
	}
	const before = url.searchParams.get('before');
	if (before !== null && !isGameId(before)) {
		return json({ message: '找不到這場對局' }, { status: 400 });
	}

	try {
		const page = await listGameHistory(locals.user.id, before ?? undefined);
		return json(page, { headers: privateHeaders });
	} catch (error) {
		console.error('獲取對局紀錄失敗:', error);
		return json({ message: '獲取對局紀錄失敗' }, { status: 500 });
	}
};
