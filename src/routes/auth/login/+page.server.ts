import { dev } from '$app/environment';
import { generateUserJWT } from '$lib/server/auth';
import { LOCALE_COOKIE, parseLocale } from '$lib/i18n/locale';
import { resendVerificationEmail } from '$lib/server/email-verification';
import { lucia } from '$lib/server/lucia';
import {
	RATE_LIMIT_MESSAGE,
	consumeRateLimit,
	getClientIp,
	releaseRateLimit
} from '$lib/server/rate-limit';
import { getInviteForReturnPath } from '$lib/server/room-invite';
import { verifyPassword } from '$lib/server/password';
import { findUserByEmail, normalizeEmail } from '$lib/server/user-email';
import { getReturnPath } from '$lib/utils/returnPath';
import type { Actions, ServerLoadEvent } from '@sveltejs/kit';
import { fail, redirect } from '@sveltejs/kit';

/**
 * Load 函式：處理頁面載入時的 server-side 邏輯
 * 場景：已登入用戶直接訪問 /auth/login（例如手動輸入網址或書籤）
 * 流程：GET /auth/login → hooks 設定 locals.user → load 檢測 → redirect 302 / → 瀏覽器跳轉
 */
export const load = async ({ locals, url }: ServerLoadEvent) => {
	const returnPath = getReturnPath(url.searchParams.get('redirectTo'));

	// 如果用戶已經登入，回到原本的房間或首頁
	if (locals.user) {
		throw redirect(302, returnPath);
	}

	return { returnPath, invite: await getInviteForReturnPath(returnPath) };
};

/**
 * Form action 登入：cookie 設定與 redirect 在同一個 HTTP response 完成，
 * 避免 client-side fetch → window.location.href 在無痕模式下的 cookie race condition。
 */
export const actions: Actions = {
	default: async ({ request, cookies, url, getClientAddress }) => {
		const formData = await request.formData();
		const email = String(formData.get('email') ?? '').trim();
		const password = String(formData.get('password') ?? '');

		if (!email || !password) {
			return fail(400, { message: '請填寫 Email 和密碼', email });
		}

		const ip = getClientIp({ request, getClientAddress });
		const accountKey = `${ip}|${normalizeEmail(email)}`;
		if (!consumeRateLimit(['loginAccount', accountKey], ['loginIp', ip])) {
			return fail(429, { message: RATE_LIMIT_MESSAGE, email });
		}

		try {
			const userData = await findUserByEmail(email);

			if (!userData) {
				return fail(401, { message: 'Email 或密碼錯誤', email });
			}

			if (!userData.passwordHash) {
				return fail(401, { message: '此帳號使用 Google 登入，請使用 Google 登入按鈕', email });
			}

			const isValidPassword = await verifyPassword(userData.passwordHash, password);
			if (!isValidPassword) {
				return fail(401, { message: 'Email 或密碼錯誤', email });
			}

			// 只計算失敗的登入
			releaseRateLimit(['loginAccount', accountKey], ['loginIp', ip]);

			if (!userData.emailVerified) {
				const resent = await resendVerificationEmail(
					userData.id,
					url.origin,
					parseLocale(cookies.get(LOCALE_COOKIE)),
					getReturnPath(url.searchParams.get('redirectTo'))
				);
				return fail(403, {
					message: resent
						? '請先驗證您的 Email 地址。我們已重新發送驗證郵件，請檢查您的信箱（包括垃圾郵件資料夾）。'
						: '請先驗證您的 Email 地址。驗證郵件目前無法寄出，請稍後再登入一次；先前收到的驗證連結若未過期，仍可使用。',
					email,
					requiresVerification: true
				});
			}

			// 建立 Lucia Session
			const session = await lucia.createSession(String(userData.id), {});
			const sessionCookie = lucia.createSessionCookie(session.id);

			cookies.set(sessionCookie.name, sessionCookie.value, {
				...sessionCookie.attributes,
				path: '/'
			});

			// 同時設定 JWT cookie（向下相容，供客戶端 API 呼叫使用）
			const token = generateUserJWT(userData);
			cookies.set('jwt', token, {
				path: '/',
				httpOnly: false,
				secure: !dev,
				sameSite: 'lax',
				maxAge: 60 * 60 * 24 * 30
			});
		} catch (error) {
			console.error('登入錯誤:', error);
			return fail(500, { message: '伺服器錯誤，請稍後再試' });
		}

		// Cookie 設定與 redirect 在同一個 response → 無 race condition
		throw redirect(303, getReturnPath(url.searchParams.get('redirectTo')));
	}
};
