import { verifyPlayerInRoom } from '$lib/server/api-helpers';
import { ensureInviteCode } from '$lib/server/room-invite';
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

const headers = { 'Cache-Control': 'private, no-store' };

/** 房內每個人都能邀請；沒有代碼時會建立，因此使用 POST */
export const POST: RequestHandler = async ({ request, params }) => {
	const verified = await verifyPlayerInRoom(request, params.name!);
	if ('error' in verified) return verified.error;

	const result = await ensureInviteCode(verified.game.id, verified.user.id);
	if (!result.ok) {
		return json({ message: result.message }, { status: result.status, headers });
	}
	return json({ code: result.code }, { headers });
};
