import { redirect } from '@sveltejs/kit';
import { getLoginPath } from '$lib/utils/returnPath';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params, url }) => {
	// 檢查用戶是否已登入
	if (!locals.user) {
		// 未登入，登入後回到原本的房間
		throw redirect(302, getLoginPath(url.pathname));
	}

	// 重定向到 lobby 頁面
	throw redirect(302, `/room/${params.name}/lobby`);
};
