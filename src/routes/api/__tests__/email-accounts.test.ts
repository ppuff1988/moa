import { randomUUID } from 'node:crypto';
import type { Cookies, RequestEvent } from '@sveltejs/kit';
import { eq, inArray } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { db } from '$lib/server/db';
import { passwordResetToken, session, user } from '$lib/server/db/schema';
import { queueEmailVerification, queuePasswordResetEmail } from '$lib/server/email';
import { hashPassword } from '$lib/server/password';
import { POST as forgotPassword } from '../auth/forgot-password/+server';
import { POST as login } from '../auth/login/+server';
import { POST as register } from '../auth/register/+server';
import { POST as resendVerification } from '../auth/resend-verification/+server';
import { actions } from '../../auth/login/+page.server';

const getClientAddress = () => '127.0.0.1';

vi.mock('$lib/server/email', () => ({
	queueEmailVerification: vi.fn(),
	queuePasswordResetEmail: vi.fn()
}));

const PASSWORD = 'password123';
const ORIGIN = 'http://localhost';
const userIds: number[] = [];

const cookies = { get: () => undefined, set: () => {} } as unknown as Cookies;

async function post(handler: unknown, body: unknown) {
	const url = new URL(`${ORIGIN}/api/auth/test`);
	const request = new Request(url, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify(body)
	});
	const response = await (handler as (event: Partial<RequestEvent>) => Promise<Response>)({
		getClientAddress,
		request,
		url,
		cookies
	});
	return { status: response.status, body: await response.json() };
}

async function submitLoginForm(email: string) {
	const url = new URL(`${ORIGIN}/auth/login`);
	const form = new FormData();
	form.set('email', email);
	form.set('password', PASSWORD);
	const request = new Request(url, { method: 'POST', body: form });
	return actions.default({ request, url, cookies, getClientAddress } as Parameters<
		typeof actions.default
	>[0]);
}

async function createUser(email: string, values: Partial<typeof user.$inferInsert> = {}) {
	const [created] = await db
		.insert(user)
		.values({
			email,
			nickname: '信箱測試',
			passwordHash: await hashPassword(PASSWORD),
			emailVerified: true,
			...values
		})
		.returning();
	userIds.push(created.id);
	return created;
}

async function readUser(id: number) {
	const [found] = await db.select().from(user).where(eq(user.id, id));
	return found;
}

const uniqueEmail = () => `Mixed.Case-${randomUUID()}@Example.com`;

beforeEach(() => {
	vi.mocked(queueEmailVerification).mockReset().mockResolvedValue('job-id');
	vi.mocked(queuePasswordResetEmail).mockReset().mockResolvedValue('job-id');
});

afterAll(async () => {
	if (userIds.length === 0) return;
	await db.delete(passwordResetToken).where(inArray(passwordResetToken.userId, userIds));
	await db.delete(session).where(inArray(session.userId, userIds));
	await db.delete(user).where(inArray(user.id, userIds));
});

describe('信箱大小寫', () => {
	it('註冊存成小寫，之後以任何大小寫登入、忘記密碼都找得到同一帳號', async () => {
		const email = uniqueEmail();
		const registered = await post(register, { email, password: PASSWORD, nickname: '信箱測試' });
		expect(registered.status).toBe(201);
		userIds.push(registered.body.user.id);
		expect(registered.body.user.email).toBe(email.toLowerCase());
		await db
			.update(user)
			.set({ emailVerified: true })
			.where(eq(user.id, userIds.at(-1)!));

		for (const input of [email, email.toUpperCase(), ` ${email.toLowerCase()} `]) {
			const result = await post(login, { email: input, password: PASSWORD });
			expect(result.status, input).toBe(200);
			expect(result.body.user.id).toBe(userIds.at(-1));
			await expect(submitLoginForm(input)).rejects.toMatchObject({ status: 303 });
		}

		expect((await post(forgotPassword, { email: email.toUpperCase() })).status).toBe(200);
		expect(vi.mocked(queuePasswordResetEmail).mock.lastCall![0]).toBe(email.toLowerCase());
	});

	it('保留大寫的舊帳號仍可用任何大小寫登入，且不能再重複註冊', async () => {
		const legacy = await createUser(uniqueEmail());

		for (const input of [legacy.email, legacy.email.toLowerCase()]) {
			const result = await post(login, { email: input, password: PASSWORD });
			expect(result.status, input).toBe(200);
			expect(result.body.user.id).toBe(legacy.id);
		}

		const duplicate = await post(register, {
			email: legacy.email.toLowerCase(),
			password: PASSWORD,
			nickname: '信箱測試'
		});
		expect(duplicate).toEqual({ status: 400, body: { message: 'Email 已被使用' } });
	});

	it('同一信箱已有兩個大小寫不同的舊帳號時，優先使用完全相同的那個', async () => {
		const upper = await createUser(uniqueEmail());
		const lower = await createUser(upper.email.toLowerCase());

		const loginId = async (email: string) =>
			(await post(login, { email, password: PASSWORD })).body.user.id;
		expect(await loginId(upper.email)).toBe(upper.id);
		expect(await loginId(lower.email)).toBe(lower.id);
		expect(await loginId(upper.email.toUpperCase())).toBe(lower.id);
	});

	it('Email 不是字串時回 400', async () => {
		for (const handler of [login, forgotPassword, resendVerification, register]) {
			const result = await post(handler, { email: { x: 1 }, password: PASSWORD, nickname: '測試' });
			expect(result.status).toBe(400);
		}
	});
});

describe('重寄驗證信', () => {
	const HOUR = 60 * 60 * 1000;

	const createUnverified = (token: string, expiresInMs: number) =>
		createUser(uniqueEmail().toLowerCase(), {
			emailVerified: false,
			emailVerificationToken: token,
			emailVerificationTokenExpiresAt: new Date(Date.now() + expiresInMs)
		});

	const entrances = [
		{
			name: '登入 API',
			send: (email: string) => post(login, { email, password: PASSWORD }),
			failureStatus: 403
		},
		{
			name: '登入表單',
			send: async (email: string) => {
				const result = (await submitLoginForm(email))!;
				return { status: result.status, body: result.data };
			},
			failureStatus: 403
		},
		{
			name: '重寄 API',
			send: (email: string) => post(resendVerification, { email }),
			failureStatus: 503
		}
	];

	it.each(entrances)(
		'$name：無法加入佇列時說明未寄出，舊連結仍有效',
		async ({ send, failureStatus }) => {
			const token = randomUUID();
			const pending = await createUnverified(token, HOUR);
			vi.mocked(queueEmailVerification).mockResolvedValue(null);

			const result = await send(pending.email);

			expect(result.status).toBe(failureStatus);
			expect(result.body.message).toContain('目前無法寄出');
			const current = await readUser(pending.id);
			expect(current.emailVerificationToken).toBe(token);
			expect(current.emailVerificationTokenExpiresAt!.getTime()).toBeGreaterThan(Date.now());
		}
	);

	it.each(entrances)('$name：重寄沿用未過期的連結並延長期限', async ({ send }) => {
		const token = randomUUID();
		const pending = await createUnverified(token, HOUR);

		const result = await send(pending.email);

		expect(result.body.message).not.toContain('目前無法寄出');
		expect(vi.mocked(queueEmailVerification).mock.lastCall!.slice(0, 3)).toEqual([
			pending.email,
			token,
			ORIGIN
		]);
		const { emailVerificationTokenExpiresAt } = await readUser(pending.id);
		expect(emailVerificationTokenExpiresAt!.getTime()).toBeGreaterThan(Date.now() + 23 * HOUR);
	});

	it('連結已過期時換新，同時重寄的信都使用同一個連結', async () => {
		const expired = randomUUID();
		const pending = await createUnverified(expired, -HOUR);

		await Promise.all([1, 2, 3].map(() => post(resendVerification, { email: pending.email })));

		const sent = vi.mocked(queueEmailVerification).mock.calls.map(([, token]) => token);
		const { emailVerificationToken } = await readUser(pending.id);
		expect(emailVerificationToken).not.toBe(expired);
		expect(sent).toEqual([emailVerificationToken, emailVerificationToken, emailVerificationToken]);
	});

	it('註冊與忘記密碼無法寄信時不宣稱已寄出', async () => {
		vi.mocked(queueEmailVerification).mockResolvedValue(null);
		vi.mocked(queuePasswordResetEmail).mockResolvedValue(null);

		const email = uniqueEmail();
		const registered = await post(register, { email, password: PASSWORD, nickname: '信箱測試' });
		expect(registered.status).toBe(201);
		userIds.push(registered.body.user.id);
		expect(registered.body.message).toContain('目前無法寄出');

		const reset = await post(forgotPassword, { email });
		expect(reset.status).toBe(503);
		expect(reset.body.message).toContain('目前無法寄出');
	});
});
