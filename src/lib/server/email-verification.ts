import type { Locale } from '$lib/i18n/locale';
import { generateVerificationToken } from '$lib/server/auth';
import { db } from '$lib/server/db';
import { user } from '$lib/server/db/schema';
import { queueEmailVerification } from '$lib/server/email';
import { consumeRateLimit } from '$lib/server/rate-limit';
import { normalizeEmail } from '$lib/server/user-email';
import { eq } from 'drizzle-orm';

const VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;

/**
 * 重新寄送驗證郵件，回傳是否已加入隊列。
 *
 * 未過期的驗證連結會沿用並延長期限，而不是換新：即使這次無法寄出，或玩家點的是較早的那封信，
 * 已收到的連結仍然有效。
 */
export async function resendVerificationEmail(
	userId: number,
	baseUrl: string,
	locale: Locale,
	returnPath = '/'
): Promise<boolean> {
	try {
		const pending = await db.transaction(async (tx) => {
			// 鎖定該列，避免同時重寄時各自產生 token，讓其中一封信失效
			const [current] = await tx.select().from(user).where(eq(user.id, userId)).for('update');
			if (!current || current.emailVerified) return null;

			if (!consumeRateLimit(['mailAddress', normalizeEmail(current.email)])) return null;

			const now = Date.now();
			const { emailVerificationToken: existing, emailVerificationTokenExpiresAt: expiresAt } =
				current;
			const token =
				existing && expiresAt && expiresAt.getTime() > now ? existing : generateVerificationToken();

			await tx
				.update(user)
				.set({
					emailVerificationToken: token,
					emailVerificationTokenExpiresAt: new Date(now + VERIFICATION_TTL_MS)
				})
				.where(eq(user.id, userId));
			return { email: current.email, token };
		});
		if (!pending) return false;

		const jobId = await queueEmailVerification(
			pending.email,
			pending.token,
			baseUrl,
			locale,
			returnPath
		);
		return jobId !== null;
	} catch (error) {
		console.error('重新發送驗證郵件失敗:', error);
		return false;
	}
}
