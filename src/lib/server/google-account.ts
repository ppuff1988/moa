import { db } from '$lib/server/db';
import { oauthAccount, session, user, type User } from '$lib/server/db/schema';
import { findUserByEmail, normalizeEmail } from '$lib/server/user-email';
import { and, eq, sql } from 'drizzle-orm';

export interface GoogleUser {
	sub: string; // Google 用戶 ID
	name?: string;
	email: string;
	picture?: string;
	email_verified: boolean;
}

/** 找出或建立 Google 使用者對應的帳號。Google 尚未驗證信箱時回傳 null，不能憑該信箱取得帳號。 */
export async function signInWithGoogle(googleUser: GoogleUser): Promise<User | null> {
	const [linked] = await db
		.select({ user })
		.from(oauthAccount)
		.innerJoin(user, eq(oauthAccount.userId, user.id))
		.where(
			and(eq(oauthAccount.providerId, 'google'), eq(oauthAccount.providerUserId, googleUser.sub))
		)
		.limit(1);
	if (linked) return updateFromGoogle(linked.user, googleUser);

	const email = normalizeEmail(googleUser.email);
	if (googleUser.email_verified !== true || !email) return null;

	const existing = await findUserByEmail(email);
	if (existing) return updateFromGoogle(existing, googleUser, true);

	return db.transaction(async (tx) => {
		const [created] = await tx
			.insert(user)
			.values({
				email,
				nickname: googleUser.name || email.split('@')[0],
				passwordHash: null, // OAuth 用戶不需要密碼
				avatar: googleUser.picture || null,
				emailVerified: true
			})
			.returning();
		await tx
			.insert(oauthAccount)
			.values({ providerId: 'google', providerUserId: googleUser.sub, userId: created.id });
		return created;
	});
}

/**
 * 更新頭像，需要時建立連結。
 *
 * 信箱未驗證的帳號可能是別人先用這個信箱註冊的；Google 證明了真正的擁有者後，
 * 移除原本的密碼與所有登入狀態，避免對方之後仍能登入。
 */
async function updateFromGoogle(
	account: User,
	googleUser: GoogleUser,
	createLink = false
): Promise<User> {
	return db.transaction(async (tx) => {
		const [current] = await tx.select().from(user).where(eq(user.id, account.id)).for('update');
		const ownsEmail =
			googleUser.email_verified === true &&
			normalizeEmail(googleUser.email) === normalizeEmail(current.email);
		const claim = !current.emailVerified && ownsEmail;

		if (createLink) {
			await tx
				.insert(oauthAccount)
				.values({ providerId: 'google', providerUserId: googleUser.sub, userId: current.id });
		}
		if (claim) await tx.delete(session).where(eq(session.userId, current.id));

		const [updated] = await tx
			.update(user)
			.set({
				avatar: googleUser.picture || current.avatar,
				...(claim && {
					passwordHash: null,
					emailVerified: true,
					emailVerificationToken: null,
					emailVerificationTokenExpiresAt: null,
					tokenVersion: sql`${user.tokenVersion} + 1`
				})
			})
			.where(eq(user.id, current.id))
			.returning();
		return updated;
	});
}
