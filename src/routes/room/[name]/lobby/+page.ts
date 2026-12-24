import type { Messages } from '$lib/i18n/messages/zh-TW';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ params }) => {
	const roomName = params.name;

	return {
		title: (messages: Messages) => messages.lobby.pageTitle(roomName),
		description: (messages: Messages) => messages.lobby.pageDescription(roomName)
	};
};
