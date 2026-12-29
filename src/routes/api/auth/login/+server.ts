import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import {
	consumeRateLimit,
	getClientIp,
	rateLimitedResponse,
	releaseRateLimit
} from '$lib/server/rate-limit';
import { verifyPassword } from '$lib/server/password';
import { generateUserJWT } from '$lib/server/auth';
import { LOCALE_COOKIE, parseLocale } from '$lib/i18n/locale';
import { resendVerificationEmail } from '$lib/server/email-verification';
import { lucia } from '$lib/server/lucia';
import { findUserByEmail, normalizeEmail } from '$lib/server/user-email';

export const POST: RequestHandler = async ({ request, url, cookies, getClientAddress }) => {
	try {
		const { email, password } = await request.json();

		if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
			return json({ message: '請填寫 Email 和密碼' }, { status: 400 });
		}

		const ip = getClientIp({ request, getClientAddress });
		const accountKey = `${ip}|${normalizeEmail(email)}`;
		if (!consumeRateLimit(['loginAccount', accountKey], ['loginIp', ip])) {
			return rateLimitedResponse();
		}

		const userData = await findUserByEmail(email);

		if (!userData) {
			return json({ message: 'Email 或密碼錯誤' }, { status: 401 });
		}

		// 檢查是否為 OAuth 用戶（沒有密碼）
		if (!userData.passwordHash) {
			return json({ message: '此帳號使用 Google 登入，請使用 Google 登入按鈕' }, { status: 401 });
		}

		const isValidPassword = await verifyPassword(userData.passwordHash, password);
		if (!isValidPassword) {
			return json({ message: 'Email 或密碼錯誤' }, { status: 401 });
		}

		// 只計算失敗的登入
		releaseRateLimit(['loginAccount', accountKey], ['loginIp', ip]);

		// 檢查 Email 是否已驗證
		if (!userData.emailVerified) {
			const resent = await resendVerificationEmail(
				userData.id,
				url.origin,
				parseLocale(cookies.get(LOCALE_COOKIE))
			);

			return json(
				{
					message: resent
						? '請先驗證您的 Email 地址。我們已重新發送驗證郵件，請檢查您的信箱（包括垃圾郵件資料夾）。'
						: '請先驗證您的 Email 地址。驗證郵件目前無法寄出，請稍後再登入一次；先前收到的驗證連結若未過期，仍可使用。',
					requiresVerification: true
				},
				{ status: 403 }
			);
		}

		// 創建 Lucia session
		const session = await lucia.createSession(String(userData.id), {});
		const sessionCookie = lucia.createSessionCookie(session.id);

		cookies.set(sessionCookie.name, sessionCookie.value, {
			...sessionCookie.attributes,
			path: '/'
		});

		// 同時生成 JWT token（向下相容）
		const token = generateUserJWT(userData);

		return json(
			{
				message: '登入成功',
				token,
				user: {
					id: userData.id,
					email: userData.email
				}
			},
			{ status: 200 }
		);
	} catch (error) {
		console.error('登入錯誤:', error);
		return json({ message: '伺服器錯誤，請稍後再試' }, { status: 500 });
	}
};
