import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { verifyHostPermission, verifyPlayerInRoom } from '$lib/server/api-helpers';
import { privateHeaders } from '$lib/server/private-headers';
import { requireOpenRoom, updateDiscordInvite } from '$lib/server/room-discord';
import { toRoomErrorResponse } from '$lib/server/room-error';
import { parseInviteInput } from '$lib/server/room-settings';
import { getSocketIO } from '$lib/server/socket';

// 唯一會把房間連結送到前端的端點
export const GET: RequestHandler = async ({ request, params, setHeaders }) => {
	setHeaders(privateHeaders);
	const verified = await verifyPlayerInRoom(request, params.name!);
	if ('error' in verified) return verified.error;
	const { game, user } = verified;

	try {
		requireOpenRoom(game.status);
	} catch (error) {
		return toRoomErrorResponse(error, 'discord', '讀取 Discord 連結失敗');
	}
	return json({ discordInviteUrl: game.discordInviteUrl, canEdit: game.hostId === user.id });
};

export const PATCH: RequestHandler = async ({ request, params, setHeaders }) => {
	setHeaders(privateHeaders);
	const verified = await verifyHostPermission(request, params.name!);
	if ('error' in verified) return verified.error;
	const { game, user } = verified;

	let body: { discordInviteUrl?: unknown } | null;
	try {
		body = await request.json();
	} catch {
		return json({ message: '無效的 JSON 格式' }, { status: 400 });
	}

	try {
		const discordInviteUrl = parseInviteInput(body?.discordInviteUrl);
		await updateDiscordInvite(game.id, user.id, discordInviteUrl);
		// 只通知有變更，內容由各成員重新讀取
		getSocketIO()?.to(game.roomName).emit('discord-link-updated');
		return json({ discordInviteUrl, canEdit: true });
	} catch (error) {
		return toRoomErrorResponse(error, 'discord', '儲存 Discord 連結失敗');
	}
};
