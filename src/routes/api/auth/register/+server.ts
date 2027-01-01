import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { db } from '$lib/server/db';
import { user } from '$lib/server/db/schema';
import { consumeRateLimit, getClientIp, rateLimitedResponse } from '$lib/server/rate-limit';
import { hashPassword } from '$lib/server/password';
import { LOCALE_COOKIE, parseLocale } from '$lib/i18n/locale';
import { queueEmailVerification } from '$lib/server/email';
import { generateVerificationToken } from '$lib/server/auth';
import { findUserByEmail, normalizeEmail } from '$lib/server/user-email';
import { getReturnPath } from '$lib/utils/returnPath';
import { env } from '$env/dynamic/private';

export const POST: RequestHandler = async ({ request, cookies, getClientAddress }) => {
	try {
		// 檢查 Content-Type
		const contentType = request.headers.get('content-type');
		if (!contentType || !contentType.includes('application/json')) {
			return json({ message: '請求格式錯誤，需要 JSON 格式' }, { status: 400 });
		}

		// 安全解析 JSON
		let body;
		try {
			const text = await request.text();
			body = JSON.parse(text);
		} catch {
			// 解析錯誤的訊息會包含部分內容（可能有密碼），不可寫入 log
			return json({ message: 'JSON 格式錯誤' }, { status: 400 });
		}

		const { password, nickname, confirmPassword } = body;
		const email = normalizeEmail(body.email);

		// 驗證輸入
		if (!email || !password || !nickname) {
			return json({ message: '請填寫所有必填欄位' }, { status: 400 });
		}

		// 檢查密碼確認
		if (confirmPassword && password !== confirmPassword) {
			return json({ message: '密碼不一致' }, { status: 400 });
		}

		// 更嚴格的 Email 驗證，防止 XSS 攻擊
		// 1. 檢查是否包含危險字符
		const dangerousChars = /[<>'"(){}[\]\\]/;
		if (dangerousChars.test(email)) {
			return json({ message: '請輸入有效的 Email 格式' }, { status: 400 });
		}

		// 2. 標準 Email 格式驗證
		const emailRegex = /^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
		if (!emailRegex.test(email)) {
			return json({ message: '請輸入有效的 Email 格式' }, { status: 400 });
		}

		// 密碼驗證
		// 檢查是否只包含空白字符
		if (password.trim().length === 0) {
			return json({ message: '密碼不能只包含空白字符' }, { status: 400 });
		}

		if (password.length < 6) {
			return json({ message: '密碼至少需要 6 個字元' }, { status: 400 });
		}

		if (password.length > 100) {
			return json({ message: '密碼最多 100 個字元' }, { status: 400 });
		}

		// 暱稱驗證
		if (nickname.length < 2) {
			return json({ message: '暱稱至少需要 2 個字元' }, { status: 400 });
		}

		if (nickname.length > 50) {
			return json({ message: '暱稱最多 50 個字元' }, { status: 400 });
		}

		// 檢查 nickname 中的危險 HTML/Script 標籤
		if (/<script|<\/script|javascript:|onerror=|onload=/i.test(nickname)) {
			return json({ message: '暱稱包含不允許的內容' }, { status: 400 });
		}

		if (!consumeRateLimit(['registerIp', getClientIp({ request, getClientAddress })])) {
			return rateLimitedResponse();
		}

		// 檢查 Email 是否已存在（不分大小寫）
		if (await findUserByEmail(email)) {
			return json({ message: 'Email 已被使用' }, { status: 400 });
		}

		// 建立新使用者
		const passwordHash = await hashPassword(password);

		// 生成 email 驗證 token
		const verificationToken = generateVerificationToken();
		const verificationTokenExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 小時後過期

		// 插入用戶資料（使用正規化的 email）
		const [newUser] = await db
			.insert(user)
			.values({
				email,
				nickname,
				passwordHash,
				emailVerified: false,
				emailVerificationToken: verificationToken,
				emailVerificationTokenExpiresAt: verificationTokenExpiresAt
			})
			.returning();

		// 將驗證郵件加入隊列（非阻塞）
		const baseUrl = env.DEPLOY_URL || `${request.url.split('/api')[0]}`;
		const jobId = await queueEmailVerification(
			email,
			verificationToken,
			baseUrl,
			parseLocale(cookies.get(LOCALE_COOKIE)),
			getReturnPath(typeof body.redirectTo === 'string' ? body.redirectTo : null)
		);

		return json(
			{
				// 帳號已建立，寄信失敗不影響註冊；登入時會自動重寄
				message: jobId
					? '註冊成功！請檢查您的信箱以驗證 Email 地址'
					: '註冊成功，但驗證郵件目前無法寄出。請稍後登入，系統會重新寄送。',
				requiresVerification: true,
				user: {
					id: newUser.id,
					email: newUser.email,
					nickname: newUser.nickname
				}
			},
			{ status: 201 }
		);
	} catch (error) {
		console.error('註冊錯誤:', error);
		return json({ message: '伺服器錯誤，請稍後再試' }, { status: 500 });
	}
};
