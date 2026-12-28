import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { LOCALES, type Locale } from '$lib/i18n/locale';
import { queueEmailVerification, queuePasswordResetEmail } from '$lib/server/email';
import { queueEmail, type EmailJob } from '$lib/server/email-queue';

vi.mock('$lib/server/email-queue', () => ({
	queueEmail: vi.fn().mockResolvedValue('test-job-id')
}));

const BASE_URL = 'https://example.com';
const EMAILS = [
	{
		name: '驗證信',
		queue: queueEmailVerification,
		link: `${BASE_URL}/api/auth/verify-email?token=test-token`,
		subjects: {
			'zh-TW': '驗證您的 Email - 古董局中局',
			'zh-CN': '验证您的邮箱 - 古董局中局',
			en: 'Verify your email - The Deception of Antiques'
		}
	},
	{
		name: '重設密碼信',
		queue: queuePasswordResetEmail,
		link: `${BASE_URL}/auth/reset-password?token=test-token`,
		subjects: {
			'zh-TW': '重置您的密碼 - 古董局中局',
			'zh-CN': '重置您的密码 - 古董局中局',
			en: 'Reset your password - The Deception of Antiques'
		}
	}
] satisfies { subjects: Record<Locale, string>; [key: string]: unknown }[];

async function queued(queue: typeof queueEmailVerification, locale?: Locale): Promise<EmailJob> {
	await queue('user@example.com', 'test-token', BASE_URL, locale);
	return vi.mocked(queueEmail).mock.lastCall![0];
}

describe.each(EMAILS)('$name的語言', ({ queue, link, subjects }) => {
	beforeEach(() => vi.clearAllMocks());

	it.each(LOCALES)('%s：主旨與語言標示正確，連結不變', async (locale) => {
		const { to, subject, html, text } = await queued(queue, locale);

		expect(to).toBe('user@example.com');
		expect(subject).toBe(subjects[locale]);
		expect(html).toContain(`<html lang="${locale}">`);
		expect(html).toContain(`<a href="${link}" class="action-button">`);
		expect(text).toContain(`\n${link}\n`);
		expect(html + text).not.toContain('undefined');
	});

	it('沒有指定語言時使用繁體中文', async () => {
		expect(await queued(queue)).toEqual(await queued(queue, 'zh-TW'));
	});

	it('英文信沒有殘留中文', async () => {
		const { subject, html, text } = await queued(queue, 'en');

		expect(subject + html + text).not.toMatch(/\p{Script=Han}/u);
	});
});

describe('寄信位置與 worker', () => {
	it('每個寄信位置都傳入使用者選擇的語言', () => {
		const routes = join(process.cwd(), 'src/routes');
		const calls = readdirSync(routes, { recursive: true, encoding: 'utf8' })
			.filter((file) => file.endsWith('.server.ts') || file.endsWith('+server.ts'))
			.flatMap((file) =>
				Array.from(
					readFileSync(join(routes, file), 'utf8').matchAll(
						/await (?:queueEmailVerification|queuePasswordResetEmail|resendVerificationEmail)\(([\s\S]*?)\);/g
					),
					([, args]) => ({ file, args })
				)
			);

		expect(calls).toHaveLength(5);
		for (const { file, args } of calls) {
			expect(args, file).toContain('parseLocale(cookies.get(LOCALE_COOKIE))');
		}
	});

	it('email.ts 只從 $lib 引用型別，因為 worker 映像檔沒有其他檔案', () => {
		const source = readFileSync(join(process.cwd(), 'src/lib/server/email.ts'), 'utf8');

		expect(source).not.toMatch(/^import (?!type )[^;]*\$lib\//m);
	});
});
