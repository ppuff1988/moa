import { verifyPlayerInRoom } from '$lib/server/api-helpers';
import { ensureInviteCode } from '$lib/server/room-invite';
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

const headers = { 'Cache-Control': 'private, no-store' };

/** 房內每個人都能邀請；沒有代碼時會建立，因此使用 POST */
export const POST: RequestHandler = async ({ request, params }) => {
	const result = await verifyPlayerInRoom(request, params.name!);
	if ('error' in result) return result.error;

	const code = await ensureInviteCode(result.game.id);
	if (!code) {
		return json({ message: '只能在等待階段執行此操作' }, { status: 400, headers });
	}
	return json({ code }, { headers });
};
