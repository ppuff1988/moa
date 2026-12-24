import type { Messages } from '$lib/i18n/messages/zh-TW';
import type { LayoutLoad } from './$types';

const metaKeyByPath: Record<string, keyof Messages['authPageMeta']> = {
	'/auth/login': 'login',
	'/auth/register': 'register',
	'/auth/forgot-password': 'forgotPassword',
	'/auth/reset-password': 'resetPassword',
	'/auth/oauth-success': 'oauthSuccess',
	'/auth/oauth-error': 'oauthError'
};

// 標題由根 layout 依目前語言產生，切換語言時不需要重新載入資料
export const load: LayoutLoad = ({ url }) => {
	const key = metaKeyByPath[url.pathname] ?? 'verification';

	return {
		title: (messages: Messages) => messages.authPageMeta[key].title,
		description: (messages: Messages) => messages.authPageMeta[key].description
	};
};
