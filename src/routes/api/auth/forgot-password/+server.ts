import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { db } from '$lib/server/db';
import { passwordResetToken, oauthAccount } from '$lib/server/db/schema';
import { eq } from 'drizzle-orm';
import { LOCALE_COOKIE, parseLocale } from '$lib/i18n/locale';
import { queuePasswordResetEmail } from '$lib/server/email';
import { consumeRateLimit, getClientIp, rateLimitedResponse } from '$lib/server/rate-limit';
import { findUserByEmail, normalizeEmail } from '$lib/server/user-email';
import crypto from 'crypto';
import { env } from '$env/dynamic/private';

/**
 * POST /api/auth/forgot-password
 * 請求重置密碼
 */
export const POST: RequestHandler = async ({ request, cookies, getClientAddress }) => {
	try {
		const { email } = await request.json();

		if (!normalizeEmail(email)) {
			return json({ message: '請輸入 Email' }, { status: 400 });
		}

		// 查詢帳號前就檢查，回應不會透露信箱是否已註冊
		if (
			!consumeRateLimit(
				['mailAddress', normalizeEmail(email)],
				['mailIp', getClientIp({ request, getClientAddress })]
			)
		) {
			return rateLimitedResponse();
		}

		// 查詢用戶
		const userData = await findUserByEmail(email);

		// 即使用戶不存在也返回成功，避免暴露用戶資訊
		if (!userData) {
			return json(
				{
					message: '如果該 Email 已註冊，您將收到密碼重置郵件'
				},
				{ status: 200 }
			);
		}

		// 檢查是否為 OAuth 用戶（沒有密碼）
		const oauthAccounts = await db
			.select()
			.from(oauthAccount)
			.where(eq(oauthAccount.userId, userData.id))
			.limit(1);

		if (oauthAccounts.length > 0 || !userData.passwordHash) {
			return json(
				{
					message: '此帳號使用第三方登入（如 Google），無法重置密碼'
				},
				{ status: 400 }
			);
		}

		// 生成重置 token
		const resetToken = crypto.randomBytes(32).toString('hex');
		const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 小時後過期

		// 儲存 token
		await db.insert(passwordResetToken).values({
			userId: userData.id,
			token: resetToken,
			expiresAt
		});

		// 將郵件加入隊列（非阻塞，立即返回）
		const baseUrl = env.DEPLOY_URL || `${request.url.split('/api')[0]}`;
		const jobId = await queuePasswordResetEmail(
			userData.email,
			resetToken,
			baseUrl,
			parseLocale(cookies.get(LOCALE_COOKIE))
		);

		if (!jobId) {
			return json({ message: '密碼重置郵件目前無法寄出，請稍後再試' }, { status: 503 });
		}

		return json(
			{
				message: '密碼重置郵件已發送，請檢查您的信箱'
			},
			{ status: 200 }
		);
	} catch (error) {
		console.error('忘記密碼錯誤:', error);
		return json({ message: '伺服器錯誤，請稍後再試' }, { status: 500 });
	}
};
