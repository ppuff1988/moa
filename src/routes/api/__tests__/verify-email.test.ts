import { randomUUID } from 'node:crypto';
import { inArray } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';

import { db } from '$lib/server/db';
import { user } from '$lib/server/db/schema';
import { API_BASE } from './helpers';

const PAGES = [
	{
		cookie: undefined,
		lang: 'zh-TW',
		success: 'Email 驗證成功！',
		verified: 'Email 已驗證',
		invalid: '驗證連結無效或已過期'
	},
	{
		cookie: 'moa_locale=zh-CN',
		lang: 'zh-CN',
		success: '邮箱验证成功！',
		verified: '邮箱已验证',
		invalid: '验证链接无效或已过期'
	},
	{
		cookie: 'moa_locale=en',
		lang: 'en',
		success: 'Email verified!',
		verified: 'Email already verified',
		invalid: 'This link is invalid or has expired'
	},
	{
		cookie: 'moa_locale=unknown',
		lang: 'zh-TW',
		success: 'Email 驗證成功！',
		verified: 'Email 已驗證',
		invalid: '驗證連結無效或已過期'
	}
];

describe('GET /api/auth/verify-email 結果頁的語言', () => {
	const userIds: number[] = [];

	afterAll(async () => {
		if (userIds.length > 0) await db.delete(user).where(inArray(user.id, userIds));
	});

	async function createUser(emailVerified: boolean): Promise<string> {
		const token = randomUUID();
		const [created] = await db
			.insert(user)
			.values({
				email: `verify-${token}@example.com`,
				nickname: 'Verify Email Test',
				emailVerified,
				emailVerificationToken: token,
				emailVerificationTokenExpiresAt: new Date(Date.now() + 60_000)
			})
			.returning({ id: user.id });
		userIds.push(created.id);
		return token;
	}

	async function open(token: string, cookie?: string): Promise<{ status: number; html: string }> {
		const response = await fetch(`${API_BASE}/api/auth/verify-email?token=${token}`, {
			headers: cookie ? { cookie } : {}
		});
		return { status: response.status, html: await response.text() };
	}

	it.each(PAGES)('$cookie → $lang', async ({ cookie, lang, success, verified, invalid }) => {
		const token = await createUser(false);

		const first = await open(token, cookie);
		expect(first.status).toBe(200);
		expect(first.html).toContain(`<html lang="${lang}">`);
		expect(first.html).toContain(`<h1 class="success-title">${success}</h1>`);
		expect(first.html).toContain("localStorage.setItem('jwt_token'");

		const again = await open(token, cookie);
		expect(again.status).toBe(400);
		expect(again.html).toContain(`<html lang="${lang}">`);
		expect(again.html).toContain(`<h1 class="error-title">${invalid}</h1>`);
		expect(again.html).not.toContain('jwt_token');

		const already = await open(await createUser(true), cookie);
		expect(already.status).toBe(200);
		expect(already.html).toContain(`<h1 class="success-title">${verified}</h1>`);
		expect(already.html).not.toContain('jwt_token');
	});
});
