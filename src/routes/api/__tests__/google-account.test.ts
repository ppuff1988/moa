import { db } from '$lib/server/db';
import { oauthAccount, session, user } from '$lib/server/db/schema';
import { signInWithGoogle } from '$lib/server/google-account';
import { eq, inArray } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';

const run = `google-${Date.now()}`;
const createdIds: number[] = [];

async function createAccount(name: string, emailVerified: boolean) {
	const [created] = await db
		.insert(user)
		.values({
			email: `${run}-${name}@example.com`,
			nickname: name,
			isTest: true,
			passwordHash: 'old-hash',
			emailVerified,
			emailVerificationToken: emailVerified ? null : `${run}-${name}`
		})
		.returning();
	createdIds.push(created.id);
	await db
		.insert(session)
		.values({ id: `${run}-${name}`, userId: created.id, expiresAt: new Date(Date.now() + 60_000) });
	return created;
}

const google = (name: string, email_verified = true) => ({
	sub: `${run}-${name}`,
	name,
	email: `${run}-${name}@example.com`,
	picture: 'https://lh3.googleusercontent.com/a/test',
	email_verified
});
const sessionsOf = (id: number) => db.select().from(session).where(eq(session.userId, id));

describe('signInWithGoogle', () => {
	afterAll(async () => {
		if (createdIds.length === 0) return;
		await db.delete(oauthAccount).where(inArray(oauthAccount.userId, createdIds));
		await db.delete(session).where(inArray(session.userId, createdIds));
		await db.delete(user).where(inArray(user.id, createdIds));
	});

	it('連結未驗證的帳號時移除原密碼與登入狀態', async () => {
		const account = await createAccount('unverified', false);
		const result = await signInWithGoogle(google('unverified'));

		expect(result).toMatchObject({
			id: account.id,
			passwordHash: null,
			emailVerified: true,
			emailVerificationToken: null,
			tokenVersion: account.tokenVersion + 1
		});
		expect(await sessionsOf(account.id)).toHaveLength(0);
	});

	it('先前已連結但仍未驗證的帳號，下次登入時同樣處理', async () => {
		const account = await createAccount('linked', false);
		await db
			.insert(oauthAccount)
			.values({ providerId: 'google', providerUserId: `${run}-linked`, userId: account.id });

		expect(await signInWithGoogle(google('linked'))).toMatchObject({
			id: account.id,
			passwordHash: null,
			emailVerified: true
		});
	});

	it('已驗證的帳號保留密碼與登入狀態', async () => {
		const account = await createAccount('verified', true);
		for (let i = 0; i < 2; i++) {
			expect(await signInWithGoogle(google('verified'))).toMatchObject({
				id: account.id,
				passwordHash: 'old-hash',
				tokenVersion: account.tokenVersion
			});
		}
		expect(await sessionsOf(account.id)).toHaveLength(1);
	});

	it('Google 未驗證信箱時不能取得既有帳號，也不建立帳號', async () => {
		const account = await createAccount('victim', true);
		expect(await signInWithGoogle(google('victim', false))).toBeNull();
		expect(await signInWithGoogle(google('nobody', false))).toBeNull();
		expect(
			await db.select().from(oauthAccount).where(eq(oauthAccount.userId, account.id))
		).toHaveLength(0);
	});

	it('新使用者建立已驗證的帳號，再次登入為同一帳號', async () => {
		const created = await signInWithGoogle(google('new'));
		createdIds.push(created!.id);
		expect(created).toMatchObject({ nickname: 'new', emailVerified: true, passwordHash: null });
		expect((await signInWithGoogle(google('new')))?.id).toBe(created!.id);
	});
});
