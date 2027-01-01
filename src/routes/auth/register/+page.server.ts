import { getInviteForReturnPath } from '$lib/server/room-invite';
import { getReturnPath } from '$lib/utils/returnPath';
import { redirect } from '@sveltejs/kit';
import type { ServerLoadEvent } from '@sveltejs/kit';

export const load = async ({ locals, url }: ServerLoadEvent) => {
	const returnPath = getReturnPath(url.searchParams.get('redirectTo'));

	// 如果用戶已經登入，回到邀請連結或首頁
	if (locals.user) {
		throw redirect(302, returnPath);
	}

	return { returnPath, invite: await getInviteForReturnPath(returnPath) };
};
