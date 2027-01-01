import { expect, test } from '@playwright/test';
import { createSmokeUser, loginThroughApi, seedSmokeUsers } from './fixtures';

test('更新公告在首頁顯示到玩家關閉或看過完整內容為止', async ({ page, request }) => {
	const user = createSmokeUser('updates');
	await seedSmokeUsers(request, [user]);
	await loginThroughApi(page, user);

	const notice = page.getByRole('complementary', { name: '更新公告' });
	await expect(notice).toBeVisible();

	// 頁面載入完成前的點擊不會有反應，因此重試到關閉為止
	await expect(async () => {
		await notice.getByRole('button', { name: '關閉更新公告' }).click({ timeout: 1000 });
		await expect(notice).toBeHidden({ timeout: 1000 });
	}).toPass({ timeout: 10_000 });
	await page.reload();
	await expect(page.getByRole('button', { name: /創建房間/ })).toBeVisible();
	await expect(notice).toBeHidden();
	// 關閉提示後，公告區仍固定顯示
	await expect(page.getByRole('region', { name: '公告區' })).toBeVisible();

	await page.context().clearCookies({ name: 'moa_seen_update' });
	await page.reload();
	await notice.getByRole('link', { name: '查看更新內容' }).click();
	await expect(page.getByRole('heading', { level: 1, name: '更新公告' })).toBeVisible();
	// 頁面啟動完成後才會記下已看過
	await expect
		.poll(async () =>
			(await page.context().cookies()).some((cookie) => cookie.name === 'moa_seen_update')
		)
		.toBe(true);
	await page.getByRole('link', { name: '返回首頁' }).click();
	await expect(page.getByRole('button', { name: /創建房間/ })).toBeVisible();
	await expect(notice).toBeHidden();
});
