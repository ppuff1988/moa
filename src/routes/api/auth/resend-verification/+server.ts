import { json, type RequestEvent } from '@sveltejs/kit';
import { LOCALE_COOKIE, parseLocale } from '$lib/i18n/locale';
import { resendVerificationEmail } from '$lib/server/email-verification';
import { consumeRateLimit, getClientIp, rateLimitedResponse } from '$lib/server/rate-limit';
import { findUserByEmail, normalizeEmail } from '$lib/server/user-email';

export async function POST({ request, url, cookies, getClientAddress }: RequestEvent) {
	try {
		const { email } = await request.json();

		if (!normalizeEmail(email)) {
			return json({ message: '請提供 Email 地址' }, { status: 400 });
		}

		if (!consumeRateLimit(['mailIp', getClientIp({ request, getClientAddress })])) {
			return rateLimitedResponse();
		}

		// 查找用戶
		const userData = await findUserByEmail(email);

		if (!userData) {
			// 為了安全，不透露用戶是否存在
			return json(
				{
					message: '如果該 Email 存在且未驗證，我們已發送驗證郵件'
				},
				{ status: 200 }
			);
		}

		// 如果已經驗證，不需要重新發送
		if (userData.emailVerified) {
			return json(
				{
					message: '此 Email 已經驗證，可以直接登入'
				},
				{ status: 200 }
			);
		}

		const resent = await resendVerificationEmail(
			userData.id,
			url.origin,
			parseLocale(cookies.get(LOCALE_COOKIE))
		);

		if (!resent) {
			return json(
				{ message: '驗證郵件目前無法寄出，請稍後再試；先前收到的驗證連結若未過期，仍可使用。' },
				{ status: 503 }
			);
		}

		return json(
			{
				message: '驗證郵件已發送，請檢查您的信箱（包括垃圾郵件資料夾）'
			},
			{ status: 200 }
		);
	} catch (error) {
		console.error('重新發送驗證郵件錯誤:', error);
		return json({ message: '伺服器錯誤，請稍後再試' }, { status: 500 });
	}
}
