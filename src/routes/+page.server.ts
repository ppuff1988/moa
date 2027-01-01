import { hasUnseenUpdate, SEEN_UPDATE_COOKIE } from '$lib/content/updates';
import { getCurrentGame } from '$lib/server/current-game';
import { privateHeaders } from '$lib/server/private-headers';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, cookies, setHeaders }) => {
	// 未登入用戶可以看到首頁（SEO 友好）
	if (!locals.user) {
		return {
			user: null,
			currentGame: null,
			defaultDiscordInviteUrl: null,
			showUpdateNotice: false
		};
	}

	setHeaders(privateHeaders);

	// 查詢用戶當前是否在遊戲中
	let currentGame = null;
	try {
		currentGame = await getCurrentGame(locals.user.id);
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
		/** 上次填寫的連結，只給本人在建房時帶入 */
		defaultDiscordInviteUrl: locals.user.defaultDiscordInviteUrl,
		showUpdateNotice: hasUnseenUpdate(cookies.get(SEEN_UPDATE_COOKIE))
	};
};
