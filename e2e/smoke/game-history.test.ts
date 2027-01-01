import { expect, test } from '@playwright/test';
import { createSmokeUser, loginThroughApi, seedSmokeUsers } from './fixtures';

test('從首頁打開歷史戰績，還沒有對局時說明原因', async ({ page, request }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	const user = createSmokeUser('history');
	await seedSmokeUsers(request, [user]);
	await loginThroughApi(page, user);
	// 沒有剛打完的遊戲時，只有創建與加入
	await expect(page.getByRole('button', { name: /回到/ })).toHaveCount(0);

	await expect(async () => {
		await page.locator('.user-button').click();
		await page.getByRole('button', { name: '歷史戰績' }).click({ timeout: 1000 });
	}).toPass({ timeout: 10_000 });
	const history = page.getByRole('dialog', { name: '歷史戰績' });
	await history.getByRole('button', { name: '對局紀錄' }).click();
	await expect(history.getByText('尚無完成的遊戲記錄')).toBeVisible();

	await page.keyboard.press('Escape');
	await expect(history).toBeHidden();
});
