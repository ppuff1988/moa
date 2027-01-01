import type { Messages } from '$lib/i18n/messages/zh-TW';
import type { PageLoad } from './$types';

export const load: PageLoad = ({ data }) => {
	const { invite } = data;
	return {
		...data,
		title: (messages: Messages) =>
			invite ? messages.invite.pageTitle(invite.hostNickname) : messages.invite.invalidTitle,
		description: (messages: Messages) =>
			invite ? messages.invite.pageDescription(invite.roomName) : messages.invite.invalidMessage
	};
};
