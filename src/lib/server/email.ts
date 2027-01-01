/**
 * Email 郵件服務
 * 使用 nodemailer 發送郵件
 */
import type { Transporter } from 'nodemailer';
import nodemailer from 'nodemailer';

// 只引用型別：worker 映像檔不含 src/lib/i18n，執行時不能從那裡載入內容
import type { Locale } from '$lib/i18n/locale';

// 兼容 SvelteKit 和獨立 Node.js 環境
let env: Record<string, string | undefined>;
try {
	// 嘗試載入 SvelteKit 的 env
	const svelteEnv = await import('$env/dynamic/private');
	env = svelteEnv.env;
} catch {
	// 在獨立環境中使用 process.env
	env = process.env;
}

// 建立 SMTP transporter
let transporter: Transporter | null = null;

function getTransporter(): Transporter {
	if (!transporter) {
		// Check if SMTP is configured
		if (!env.SMTP_HOST || !env.SMTP_USER) {
			// 在測試環境中，使用 mock transporter
			if (process.env.NODE_ENV === 'test' || env.NODE_ENV === 'test') {
				console.log('📧 測試環境：使用 mock SMTP transporter');
				transporter = nodemailer.createTransport({
					host: 'localhost',
					port: 1025,
					secure: false,
					auth: undefined
				});
				return transporter;
			}
			throw new Error(
				'SMTP configuration is not set. Please configure SMTP environment variables.'
			);
		}

		const config = {
			host: env.SMTP_HOST,
			port: parseInt(env.SMTP_PORT || '587'),
			secure: env.SMTP_SECURE === 'true', // true for 465, false for other ports
			auth: {
				user: env.SMTP_USER,
				pass: env.SMTP_PASSWORD || ''
			},
			// nodemailer 預設最多等 10 分鐘，會卡住後面的郵件與 Worker 關機
			connectionTimeout: 10_000,
			greetingTimeout: 10_000,
			socketTimeout: 20_000
		};

		console.log('📧 初始化 SMTP 連線:', {
			host: config.host,
			port: config.port,
			secure: config.secure,
			user: config.auth.user
		});

		transporter = nodemailer.createTransport(config);
	}

	return transporter;
}

/**
 * 郵件配置介面
 */
interface EmailConfig {
	to: string;
	subject: string;
	html: string;
	text?: string;
}

interface EmailTemplateText {
	subject: string;
	title: string;
	heading: string;
	intro: string;
	/** 純文字版沒有按鈕，改為說明使用連結 */
	introPlain: string;
	action: string;
	expiry: string;
	expiryPlain: string;
	notes: [string, string];
}

type EmailTemplateType = 'passwordReset' | 'emailVerification';

interface EmailText extends Record<EmailTemplateType, EmailTemplateText> {
	fontFamily: string;
	greeting: string;
	noticeTitle: string;
	supportLead: string;
	supportLink: string;
	supportPlain: string;
	footerName: string;
	footerNotice: string;
}

/** 信件文字。新增語言時，缺少翻譯會讓型別檢查失敗。 */
const emailTexts: Record<Locale, EmailText> = {
	'zh-TW': {
		fontFamily: "'Microsoft JhengHei', 'PingFang TC', 'Noto Sans TC', sans-serif",
		greeting: '您好，',
		noticeTitle: '重要提醒：',
		supportLead: '如有任何問題，歡迎',
		supportLink: '聯絡客服',
		supportPlain: '如有任何問題，歡迎聯繫我們的客服團隊。',
		footerName: '古董局中局非官方APP',
		footerNotice: '此為系統自動發送的郵件，請勿直接回覆。',
		emailVerification: {
			subject: '驗證您的 Email - 古董局中局',
			title: '驗證您的 Email',
			heading: '歡迎加入古董局中局！',
			intro: '感謝您註冊古董局中局帳號！請點擊下方按鈕來驗證您的 Email 地址：',
			introPlain: '感謝您註冊古董局中局帳號！請使用以下連結來驗證您的 Email 地址：',
			action: '驗證 Email',
			expiry: '此驗證連結將在 <strong>24 小時</strong> 後失效',
			expiryPlain: '此驗證連結將在 24 小時後失效',
			notes: ['驗證完成後即可開始使用所有功能', '如果您沒有註冊帳號，請忽略此郵件']
		},
		passwordReset: {
			subject: '重置您的密碼 - 古董局中局',
			title: '重置密碼',
			heading: '重置密碼',
			intro: '我們收到了您的密碼重置請求。請點擊下方按鈕來重置您的密碼：',
			introPlain: '我們收到了您的密碼重置請求。請使用以下連結來重置您的密碼：',
			action: '重置密碼',
			expiry: '此連結將在 <strong>1 小時</strong> 後失效',
			expiryPlain: '此連結將在 1 小時後失效',
			notes: ['如果您沒有請求重置密碼，請忽略此郵件', '為了您的帳號安全，請勿將此連結分享給他人']
		}
	},
	'zh-CN': {
		fontFamily: "'Microsoft YaHei', 'PingFang SC', 'Noto Sans SC', sans-serif",
		greeting: '您好，',
		noticeTitle: '重要提示：',
		supportLead: '如有任何问题，欢迎',
		supportLink: '联系客服',
		supportPlain: '如有任何问题，欢迎联系我们的客服团队。',
		footerName: '古董局中局非官方APP',
		footerNotice: '此邮件由系统自动发送，请勿直接回复。',
		emailVerification: {
			subject: '验证您的邮箱 - 古董局中局',
			title: '验证您的邮箱',
			heading: '欢迎加入古董局中局！',
			intro: '感谢您注册古董局中局账号！请点击下方按钮验证您的邮箱地址：',
			introPlain: '感谢您注册古董局中局账号！请使用以下链接验证您的邮箱地址：',
			action: '验证邮箱',
			expiry: '此验证链接将在 <strong>24 小时</strong> 后失效',
			expiryPlain: '此验证链接将在 24 小时后失效',
			notes: ['验证完成后即可开始使用所有功能', '如果您没有注册账号，请忽略此邮件']
		},
		passwordReset: {
			subject: '重置您的密码 - 古董局中局',
			title: '重置密码',
			heading: '重置密码',
			intro: '我们收到了您的密码重置请求。请点击下方按钮重置您的密码：',
			introPlain: '我们收到了您的密码重置请求。请使用以下链接重置您的密码：',
			action: '重置密码',
			expiry: '此链接将在 <strong>1 小时</strong> 后失效',
			expiryPlain: '此链接将在 1 小时后失效',
			notes: ['如果您没有请求重置密码，请忽略此邮件', '为了您的账号安全，请勿将此链接分享给他人']
		}
	},
	en: {
		fontFamily: 'Arial, Helvetica, sans-serif',
		greeting: 'Hello,',
		noticeTitle: 'Please note:',
		supportLead: 'Questions? ',
		supportLink: 'Contact support',
		supportPlain: 'If you have any questions, please contact our support team.',
		footerName: 'The Deception of Antiques (unofficial app)',
		footerNotice: 'This is an automated email. Please do not reply.',
		emailVerification: {
			subject: 'Verify your email - The Deception of Antiques',
			title: 'Verify your email',
			heading: 'Welcome to The Deception of Antiques!',
			intro: 'Thanks for creating an account! Click the button below to verify your email address:',
			introPlain:
				'Thanks for creating an account! Use the link below to verify your email address:',
			action: 'Verify email',
			expiry: 'This link expires in <strong>24 hours</strong>',
			expiryPlain: 'This link expires in 24 hours',
			notes: [
				'You can use every feature once your email is verified',
				'If you did not create an account, please ignore this email'
			]
		},
		passwordReset: {
			subject: 'Reset your password - The Deception of Antiques',
			title: 'Reset password',
			heading: 'Reset password',
			intro:
				'We received a request to reset your password. Click the button below to choose a new one:',
			introPlain:
				'We received a request to reset your password. Use the link below to choose a new one:',
			action: 'Reset password',
			expiry: 'This link expires in <strong>1 hour</strong>',
			expiryPlain: 'This link expires in 1 hour',
			notes: [
				'If you did not request a password reset, please ignore this email',
				'To keep your account safe, do not share this link with anyone'
			]
		}
	}
};

/**
 * Email 模板共用樣式
 */
const getEmailStyles = (fontFamily: string): string => `
	body {
		font-family: ${fontFamily};
		line-height: 1.6;
		color: #4a3f35;
		background-color: #f5f5f5;
		margin: 0;
		padding: 0;
	}
	.container {
		max-width: 600px;
		margin: 40px auto;
		background-color: #E8D9C5;
		border-radius: 8px;
		box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
		overflow: hidden;
		border: 1px solid #7A6E5E;
	}
	.header {
		background-color: #A52422;
		color: #F5F1E8;
		padding: 30px 40px;
		text-align: center;
		border-bottom: 2px solid #C6A664;
	}
	.header h1 {
		margin: 0;
		font-size: 24px;
		font-weight: 600;
	}
	.content {
		padding: 40px;
		background-color: #E8D9C5;
	}
	.content p {
		margin: 0 0 20px 0;
		font-size: 16px;
		color: #4a3f35;
	}
	.button-container {
		text-align: center;
		margin: 30px 0;
	}
	.action-button {
		display: inline-block;
		padding: 14px 40px;
		background-color: #A52422;
		color: #F5F1E8;
		text-decoration: none;
		border-radius: 6px;
		font-size: 16px;
		font-weight: 600;
	}
	.action-button:hover {
		background-color: #8B1E1C;
	}
	.warning {
		background-color: #F5F1E8;
		border-left: 4px solid #C6A664;
		padding: 15px;
		margin: 20px 0;
		font-size: 14px;
		color: #4a3f35;
		border-radius: 4px;
	}
	.footer {
		background-color: #7A6E5E;
		padding: 20px 40px;
		text-align: center;
		font-size: 13px;
		color: #F5F1E8;
		border-top: 2px solid #C6A664;
	}
	.footer p {
		margin: 5px 0;
	}
	@media only screen and (max-width: 600px) {
		.container {
			margin: 20px;
		}
		.header, .content, .footer {
			padding: 20px;
		}
	}
`;

/**
 * Email 驗證模板
 */
function getEmailVerificationTemplate(
	verificationLink: string,
	locale: Locale
): {
	html: string;
	text: string;
} {
	const common = emailTexts[locale];
	const t = common.emailVerification;
	const html = `
<!DOCTYPE html>
<html lang="${locale}">
<head>
	<meta charset="UTF-8">
	<meta name="viewport" content="width=device-width, initial-scale=1.0">
	<title>${t.title}</title>
	<style>${getEmailStyles(common.fontFamily)}</style>
</head>
<body>
	<div class="container">
		<div class="header">
			<h1>${t.heading}</h1>
		</div>
		<div class="content">
			<p>${common.greeting}</p>
			<p>${t.intro}</p>

			<div class="button-container">
				<a href="${verificationLink}" class="action-button">${t.action}</a>
			</div>

			<div class="warning">
				<strong>${common.noticeTitle}</strong>
				<ul style="margin: 10px 0 0 0; padding-left: 20px;">
					<li>${t.expiry}</li>
					<li>${t.notes[0]}</li>
					<li>${t.notes[1]}</li>
				</ul>
			</div>


			<p style="margin-top: 30px; font-size: 14px; color: #666;">
				${common.supportLead}<a href="mailto:support@moa.sportify.tw">${common.supportLink}</a>
			</p>
		</div>
		<div class="footer">
			<p><strong>${common.footerName}</strong></p>
			<p>${common.footerNotice}</p>
		</div>
	</div>
</body>
</html>
	`;

	const text = `
${t.title}

${common.greeting}

${t.introPlain}

${verificationLink}

${common.noticeTitle}
- ${t.expiryPlain}
- ${t.notes[0]}
- ${t.notes[1]}

${common.supportPlain}

${common.footerName}
${common.footerNotice}
	`;

	return { html, text };
}

/**
 * 密碼重置模板
 */
function getPasswordResetTemplate(
	resetLink: string,
	locale: Locale
): { html: string; text: string } {
	const common = emailTexts[locale];
	const t = common.passwordReset;
	const html = `
<!DOCTYPE html>
<html lang="${locale}">
<head>
	<meta charset="UTF-8">
	<meta name="viewport" content="width=device-width, initial-scale=1.0">
	<title>${t.title}</title>
	<style>${getEmailStyles(common.fontFamily)}</style>
</head>
<body>
	<div class="container">
		<div class="header">
			<h1>${t.heading}</h1>
		</div>
		<div class="content">
			<p>${common.greeting}</p>
			<p>${t.intro}</p>

			<div class="button-container">
				<a href="${resetLink}" class="action-button">${t.action}</a>
			</div>

			<div class="warning">
				<strong>${common.noticeTitle}</strong>
				<ul style="margin: 10px 0 0 0; padding-left: 20px;">
					<li>${t.expiry}</li>
					<li>${t.notes[0]}</li>
					<li>${t.notes[1]}</li>
				</ul>
			</div>

			<p style="margin-top: 30px; font-size: 14px; color: #666;">
				${common.supportLead}<a href="mailto:support@moa.sportify.tw">${common.supportLink}</a>
			</p>
		</div>
		<div class="footer">
			<p><strong>${common.footerName}</strong></p>
			<p>${common.footerNotice}</p>
		</div>
	</div>
</body>
</html>
	`;

	const text = `
${t.title}

${common.greeting}

${t.introPlain}

${resetLink}

${common.noticeTitle}
- ${t.expiryPlain}
- ${t.notes[0]}
- ${t.notes[1]}

${common.supportPlain}

${common.footerName}
${common.footerNotice}
	`;

	return { html, text };
}

/**
 * 發送郵件
 */
export async function sendEmail(config: EmailConfig): Promise<boolean> {
	try {
		// 在測試環境中，不實際發送郵件
		if (process.env.NODE_ENV === 'test' || env.NODE_ENV === 'test') {
			console.log('📧 測試環境：模擬發送郵件到', config.to);
			console.log('📧 主題:', config.subject);
			return true;
		}

		const transport = getTransporter();

		const info = await transport.sendMail({
			from: `"${env.SMTP_FROM_NAME || '古董鑑真局｜古董局中局'}" <${env.SMTP_FROM_EMAIL || env.SMTP_USER}>`,
			to: config.to,
			subject: config.subject,
			text: config.text || '',
			html: config.html
		});

		console.log('✅ 郵件發送成功:', info.messageId);
		return true;
	} catch (error) {
		console.error('❌ 郵件發送失敗:', error);
		return false;
	}
}

/**
 * 生成郵件內容的輔助函數
 */
function generateEmailContent(
	templateType: EmailTemplateType,
	link: string,
	locale: Locale
): { html: string; text: string } {
	if (templateType === 'passwordReset') {
		return getPasswordResetTemplate(link, locale);
	} else {
		return getEmailVerificationTemplate(link, locale);
	}
}

/**
 * 發送郵件的通用輔助函數（同步發送）
 */
async function sendTemplatedEmail(
	email: string,
	token: string,
	baseUrl: string,
	templateType: EmailTemplateType,
	locale: Locale
): Promise<boolean> {
	const link =
		templateType === 'passwordReset'
			? `${baseUrl}/auth/reset-password?token=${token}`
			: `${baseUrl}/api/auth/verify-email?token=${token}`;

	const { subject } = emailTexts[locale][templateType];

	const { html, text } = generateEmailContent(templateType, link, locale);

	return sendEmail({ to: email, subject, html, text });
}

/**
 * 使用隊列發送郵件的通用輔助函數
 */
async function queueTemplatedEmail(
	email: string,
	token: string,
	baseUrl: string,
	templateType: EmailTemplateType,
	locale: Locale,
	returnPath = '/'
): Promise<string | null> {
	const { queueEmail } = await import('./email-queue');

	const link =
		templateType === 'passwordReset'
			? `${baseUrl}/auth/reset-password?token=${token}`
			: `${baseUrl}/api/auth/verify-email?token=${token}${
					returnPath === '/' ? '' : `&redirectTo=${encodeURIComponent(returnPath)}`
				}`;

	const { subject } = emailTexts[locale][templateType];

	const { html, text } = generateEmailContent(templateType, link, locale);

	return queueEmail({ to: email, subject, html, text });
}

/**
 * 發送密碼重置郵件
 */
export async function sendPasswordResetEmail(
	email: string,
	resetToken: string,
	baseUrl: string,
	locale: Locale = 'zh-TW'
): Promise<boolean> {
	return sendTemplatedEmail(email, resetToken, baseUrl, 'passwordReset', locale);
}

/**
 * 使用隊列發送密碼重置郵件
 */
export async function queuePasswordResetEmail(
	email: string,
	resetToken: string,
	baseUrl: string,
	locale: Locale = 'zh-TW'
): Promise<string | null> {
	return queueTemplatedEmail(email, resetToken, baseUrl, 'passwordReset', locale);
}

/**
 * 使用隊列發送 Email 驗證郵件
 */
export async function queueEmailVerification(
	email: string,
	verificationToken: string,
	baseUrl: string,
	locale: Locale = 'zh-TW',
	/** 驗證後要前往的站內路徑；寫在信件連結裡，換瀏覽器開信也有效 */
	returnPath: string = '/'
): Promise<string | null> {
	return queueTemplatedEmail(
		email,
		verificationToken,
		baseUrl,
		'emailVerification',
		locale,
		returnPath
	);
}
