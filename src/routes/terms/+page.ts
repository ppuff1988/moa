import type { Messages } from '$lib/i18n/messages/zh-TW';
import type { PageLoad } from './$types';

export const load: PageLoad = () => ({
	title: (messages: Messages) => messages.terms.pageTitle,
	description: (messages: Messages) => messages.terms.pageDescription
});
