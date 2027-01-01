import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { verifyHostPermission } from '$lib/server/api-helpers';
import { privateHeaders } from '$lib/server/private-headers';
import { unblockPlayer } from '$lib/server/room-blocks';
import { toRoomErrorResponse } from '$lib/server/room-error';

export const DELETE: RequestHandler = async ({ request, params, setHeaders }) => {
	setHeaders(privateHeaders);
	const verified = await verifyHostPermission(request, params.name!);
	if ('error' in verified) return verified.error;
	const { game, user } = verified;

	if (!/^[1-9]\d{0,8}$/.test(params.userId!)) {
		return json({ message: '無效的玩家ID' }, { status: 400 });
	}

	try {
		await unblockPlayer(game.id, user.id, Number(params.userId));
		return json({ message: '已解除封鎖' });
	} catch (error) {
		return toRoomErrorResponse(error, 'blocks', '解除封鎖失敗');
	}
};
