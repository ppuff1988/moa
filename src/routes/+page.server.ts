import { hasUnseenUpdate, SEEN_UPDATE_COOKIE } from '$lib/content/updates';
import { getCurrentGame, getLastGame } from '$lib/server/current-game';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, cookies }) => {
	// 未登入用戶可以看到首頁（SEO 友好）
	if (!locals.user) {
		return {
			user: null,
			currentGame: null,
			lastGame: null,
			showUpdateNotice: false
		};
	}

	// 查詢用戶當前是否在遊戲中
	let currentGame = null;
	let lastGame = null;
	try {
		currentGame = await getCurrentGame(locals.user.id);
		if (!currentGame) lastGame = await getLastGame(locals.user.id);
	} catch (error) {
		console.error('[首頁載入] 查詢當前遊戲失敗:', error);
	}

	return {
		user: {
			id: locals.user.id,
			nickname: locals.user.nickname,
			email: locals.user.email,
			avatar: locals.user.avatar
		},
		currentGame,
		/** 剛結束的上一局，只在沒有進行中的房間時提供 */
		lastGame,
		showUpdateNotice: hasUnseenUpdate(cookies.get(SEEN_UPDATE_COOKIE))
	};
};
