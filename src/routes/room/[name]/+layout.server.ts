import { redirect } from '@sveltejs/kit';
import { getLoginPath } from '$lib/utils/returnPath';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals, url }) => {
	// 檢查用戶是否已登入
	if (!locals.user) {
		// 未登入，登入後回到原本的房間
		throw redirect(302, getLoginPath(url.pathname));
	}

	return {
		user: {
			id: locals.user.id,
			nickname: locals.user.nickname,
			email: locals.user.email,
			avatar: locals.user.avatar ?? null
		}
	};
};
