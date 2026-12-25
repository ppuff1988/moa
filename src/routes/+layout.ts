import { env } from '$env/dynamic/public';
import type { Messages } from '$lib/i18n/messages/zh-TW';
import type { LayoutLoad } from './$types';

export const load: LayoutLoad = async ({ data }) => {
	return {
		...data,
		gtmId: env.PUBLIC_GTM_ID || '',
		title: (messages: Messages) => messages.home.pageTitle,
		description: (messages: Messages) => messages.home.description
	};
};
