import type { Messages } from '$lib/i18n/messages/zh-TW';
import { getDisplayRoomName } from '$lib/utils/roomPath';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ params }) => {
	const roomName = getDisplayRoomName(params.name);

	return {
		title: (m: Messages) => m.game.pageTitle(roomName),
		description: (m: Messages) => m.game.pageDescription(roomName)
	};
};
