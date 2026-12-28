import { db } from '$lib/server/db';
import { user, type User } from '$lib/server/db/schema';
import { desc, eq, sql } from 'drizzle-orm';

/** Email 的唯一格式：去除前後空白並轉為小寫。非字串一律視為未填。 */
export function normalizeEmail(value: unknown): string {
	return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

/**
 * 依 Email 找帳號，不分大小寫。
 *
 * 早期帳號可能保留大寫，甚至同一信箱因大小寫不同而有兩個帳號，因此不能只比對小寫值：
 * 先取與輸入完全相同的，再取小寫的，最後取最早建立的，讓原本能登入的方式都維持不變。
 */
export async function findUserByEmail(value: unknown): Promise<User | undefined> {
	const normalized = normalizeEmail(value);
	if (!normalized) return undefined;

	const [found] = await db
		.select()
		.from(user)
		.where(eq(sql`lower(${user.email})`, normalized))
		.orderBy(desc(eq(user.email, String(value).trim())), desc(eq(user.email, normalized)), user.id)
		.limit(1);
	return found;
}
