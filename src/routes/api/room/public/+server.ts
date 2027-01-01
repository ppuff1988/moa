import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { verifyAuthToken } from '$lib/server/api-helpers';
import { privateHeaders } from '$lib/server/private-headers';
import { listPublicRooms } from '$lib/server/public-rooms';

export const GET: RequestHandler = async ({ request, setHeaders }) => {
	setHeaders(privateHeaders);
	const authResult = await verifyAuthToken(request);
	if ('error' in authResult) return authResult.error;

	return json({ rooms: await listPublicRooms(authResult.user.id) });
};
