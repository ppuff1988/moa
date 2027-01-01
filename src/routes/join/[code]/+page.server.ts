import { getRoomInvite } from '$lib/server/room-invite';
import type { PageServerLoad } from './$types';

/**
 * 只讀取邀請內容，實際加入由頁面送出 POST。
 * 未登入時也輸出這個頁面，聊天軟體的連結預覽才讀得到邀請標題。
 */
export const load: PageServerLoad = async ({ locals, params, setHeaders }) => {
	setHeaders({ 'Cache-Control': 'private, no-store' });
	return {
		code: params.code,
		invite: await getRoomInvite(params.code),
		isLoggedIn: Boolean(locals.user)
	};
};
