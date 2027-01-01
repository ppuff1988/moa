import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { verifyHostPermission } from '$lib/server/api-helpers';
import { privateHeaders } from '$lib/server/private-headers';
import { listBlockedPlayers, requireBlockManager } from '$lib/server/room-blocks';
import { toRoomErrorResponse } from '$lib/server/room-error';

export const GET: RequestHandler = async ({ request, params, setHeaders }) => {
	setHeaders(privateHeaders);
	const verified = await verifyHostPermission(request, params.name!);
	if ('error' in verified) return verified.error;
	const { game, user } = verified;

	try {
		requireBlockManager(game, user.id);
		return json({ players: await listBlockedPlayers(game.blockedUserIds) });
	} catch (error) {
		return toRoomErrorResponse(error, 'blocks', '讀取封鎖名單失敗');
	}
};
