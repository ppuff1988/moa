import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { db } from '$lib/server/db';
import { user } from '$lib/server/db/schema';
import { eq, and, gt } from 'drizzle-orm';
import { generateUserJWT } from '$lib/server/auth';
import { getLoginPath, getReturnPath } from '$lib/utils/returnPath';
import { LOCALE_COOKIE, parseLocale, type Locale } from '$lib/i18n/locale';

interface ResultText {
	title: string;
	heading: string;
	messages: string[];
	button?: string;
}

interface VerifyEmailText {
	fontFamily: string;
	invalid: ResultText;
	alreadyVerified: ResultText;
	success: ResultText;
	/** 從邀請連結註冊時，取代成功頁的最後一句 */
	enteringRoom: string;
}

/** 結果頁由伺服器直接產生，文字放在這裡，不增加網站字典的下載量。 */
const verifyEmailTexts: Record<Locale, VerifyEmailText> = {
	'zh-TW': {
		fontFamily: "'Microsoft JhengHei', 'PingFang TC', 'Noto Sans TC', sans-serif",
		invalid: {
			title: '驗證失敗 - 古董局中局',
			heading: '驗證連結無效或已過期',
			messages: [
				'此驗證連結可能已經失效或已被使用。',
				'如需重新發送驗證郵件，請聯繫客服或重新註冊。'
			],
			button: '返回登入頁面'
		},
		alreadyVerified: {
			title: '已驗證 - 古董局中局',
			heading: 'Email 已驗證',
			messages: ['您的 Email 已經通過驗證，可以直接登入使用。'],
			button: '前往登入'
		},
		success: {
			title: '驗證成功 - 古董局中局',
			heading: 'Email 驗證成功！',
			messages: [
				'恭喜您，您的帳號已經啟用。',
				'<span class="loading">正在自動登入並跳轉至首頁...</span>'
			]
		},
		enteringRoom: '正在自動登入並進入房間...'
	},
	'zh-CN': {
		fontFamily: "'Microsoft YaHei', 'PingFang SC', 'Noto Sans SC', sans-serif",
		invalid: {
			title: '验证失败 - 古董局中局',
			heading: '验证链接无效或已过期',
			messages: [
				'此验证链接可能已经失效或已被使用。',
				'如需重新发送验证邮件，请联系客服或重新注册。'
			],
			button: '返回登录页面'
		},
		alreadyVerified: {
			title: '已验证 - 古董局中局',
			heading: '邮箱已验证',
			messages: ['您的邮箱已经通过验证，可以直接登录使用。'],
			button: '前往登录'
		},
		success: {
			title: '验证成功 - 古董局中局',
			heading: '邮箱验证成功！',
			messages: [
				'恭喜您，您的账号已经启用。',
				'<span class="loading">正在自动登录并跳转至首页...</span>'
			]
		},
		enteringRoom: '正在自动登录并进入房间...'
	},
	en: {
		fontFamily: 'Arial, Helvetica, sans-serif',
		invalid: {
			title: 'Verification failed - The Deception of Antiques',
			heading: 'This link is invalid or has expired',
			messages: [
				'This verification link may have expired or already been used.',
				'To get a new verification email, please contact support or register again.'
			],
			button: 'Back to login'
		},
		alreadyVerified: {
			title: 'Already verified - The Deception of Antiques',
			heading: 'Email already verified',
			messages: ['Your email address is already verified. You can log in now.'],
			button: 'Go to login'
		},
		success: {
			title: 'Email verified - The Deception of Antiques',
			heading: 'Email verified!',
			messages: [
				'Your account is now active.',
				'<span class="loading">Logging you in and taking you to the home page...</span>'
			]
		},
		enteringRoom: 'Logging you in and taking you to the room...'
	}
};

/**
 * 響應頁面共用樣式
 */
const getPageStyles = (fontFamily: string): string => `
	body {
		font-family: ${fontFamily};
		background-color: #f5f5f5;
		display: flex;
		justify-content: center;
		align-items: center;
		min-height: 100vh;
		margin: 0;
		padding: 20px;
	}
	.container {
		background-color: #E8D9C5;
		border-radius: 8px;
		box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
		border: 1px solid #7A6E5E;
		padding: 40px;
		max-width: 500px;
		text-align: center;
	}
	.icon {
		font-size: 64px;
		margin-bottom: 20px;
	}
	h1 {
		margin: 0 0 20px 0;
		font-size: 24px;
	}
	p {
		color: #4a3f35;
		line-height: 1.6;
		margin: 0 0 20px 0;
	}
	.button {
		display: inline-block;
		padding: 12px 30px;
		background-color: #A52422;
		color: #F5F1E8;
		text-decoration: none;
		border-radius: 6px;
		font-size: 16px;
		font-weight: 600;
		margin-top: 20px;
	}
	.button:hover {
		background-color: #8B1E1C;
	}
	.loading {
		margin-top: 20px;
		color: #7A6E5E;
		font-size: 14px;
	}
	.success-title {
		color: #22C55E;
	}
	.error-title {
		color: #A52422;
	}
`;

/**
 * 生成響應頁面
 */
function generateResponsePage(config: {
	locale: Locale;
	result: 'invalid' | 'alreadyVerified' | 'success';
	icon: string;
	headingClass: 'success-title' | 'error-title';
	buttonLink?: string;
	script?: string;
	enteringRoom?: boolean;
}): Response {
	const { fontFamily, enteringRoom, [config.result]: text } = verifyEmailTexts[config.locale];
	const messages = config.enteringRoom
		? [...text.messages.slice(0, -1), `<span class="loading">${enteringRoom}</span>`]
		: text.messages;
	const buttonHtml =
		text.button && config.buttonLink
			? `<a href="${config.buttonLink}" class="button">${text.button}</a>`
			: '';

	const scriptTag = config.script ? `<script>${config.script}</script>` : '';

	const html = `
<!DOCTYPE html>
<html lang="${config.locale}">
<head>
	<meta charset="UTF-8">
	<meta name="viewport" content="width=device-width, initial-scale=1.0">
	<title>${text.title}</title>
	<style>${getPageStyles(fontFamily)}</style>
	${scriptTag}
</head>
<body>
	<div class="container">
		<div class="icon">${config.icon}</div>
		<h1 class="${config.headingClass}">${text.heading}</h1>
		${messages.map((msg) => `<p>${msg}</p>`).join('\n\t\t')}
		${buttonHtml}
	</div>
</body>
</html>
	`;

	return new Response(html, {
		status: config.headingClass === 'error-title' ? 400 : 200,
		headers: {
			'Content-Type': 'text/html; charset=utf-8'
		}
	});
}

/**
 * GET /api/auth/verify-email?token=xxx
 * 驗證用戶的 Email 地址
 */
export const GET: RequestHandler = async ({ url, cookies }) => {
	try {
		const locale = parseLocale(cookies.get(LOCALE_COOKIE));
		const token = url.searchParams.get('token');
		const returnPath = getReturnPath(url.searchParams.get('redirectTo'));

		if (!token) {
			return json({ message: '缺少驗證 token' }, { status: 400 });
		}

		// 查詢具有此 token 且尚未過期的用戶
		const now = new Date();
		const foundUsers = await db
			.select()
			.from(user)
			.where(
				and(eq(user.emailVerificationToken, token), gt(user.emailVerificationTokenExpiresAt, now))
			)
			.limit(1);

		if (foundUsers.length === 0) {
			// Token 無效或已過期
			return generateResponsePage({
				locale,
				result: 'invalid',
				icon: '❌',
				headingClass: 'error-title',
				buttonLink: getLoginPath(returnPath)
			});
		}

		const userData = foundUsers[0];

		// 如果已經驗證過，直接重定向
		if (userData.emailVerified) {
			return generateResponsePage({
				locale,
				result: 'alreadyVerified',
				icon: '✅',
				headingClass: 'success-title',
				buttonLink: getLoginPath(returnPath)
			});
		}

		// 更新用戶為已驗證，並清除驗證 token
		await db
			.update(user)
			.set({
				emailVerified: true,
				emailVerificationToken: null,
				emailVerificationTokenExpiresAt: null
			})
			.where(eq(user.id, userData.id));

		console.log('✅ Email 驗證成功，用戶:', userData.id);

		// 生成 JWT token 並自動登入用戶
		const jwtToken = generateUserJWT({
			id: userData.id,
			email: userData.email,
			tokenVersion: userData.tokenVersion
		});

		// 返回成功頁面，並自動設定 token 和重定向
		return generateResponsePage({
			locale,
			result: 'success',
			icon: '✅',
			headingClass: 'success-title',
			enteringRoom: returnPath !== '/',
			script: `
				localStorage.setItem('jwt_token', '${jwtToken}');
				document.cookie = 'jwt=${jwtToken}; path=/; max-age=${60 * 60 * 24 * 30}; SameSite=Lax';
				setTimeout(() => {
					window.location.href = ${JSON.stringify(returnPath).replaceAll('<', '\\u003c')};
				}, 3000);
			`
		});
	} catch (error) {
		console.error('Email 驗證錯誤:', error);
		return json({ message: '伺服器錯誤，請稍後再試' }, { status: 500 });
	}
};
