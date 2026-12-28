import { expect, test } from '@playwright/test';

const LOCALES = [
	{ cookie: undefined, lang: 'zh-TW', openGraph: 'zh_TW' },
	{ cookie: 'zh-CN', lang: 'zh-CN', openGraph: 'zh_CN' },
	{ cookie: 'en', lang: 'en', openGraph: 'en_US' },
	{ cookie: 'unknown', lang: 'zh-TW', openGraph: 'zh_TW' }
];

for (const { cookie, lang, openGraph } of LOCALES) {
	test(`伺服器輸出的 HTML 標示實際語言：${cookie ?? '未選擇'}`, async ({ request }) => {
		const response = await request.get('/', {
			headers: cookie ? { cookie: `moa_locale=${cookie}` } : {}
		});
		const html = await response.text();

		expect(html).toContain(`<html lang="${lang}">`);
		expect(html).toContain(`<meta property="og:locale" content="${openGraph}"`);
	});
}

test('切換語言後，文件語言與分享標記一起更新', async ({ page }) => {
	await page.goto('/');
	const language = page.getByRole('combobox', { name: '語言' }).first();

	// 頁面載入完成前的選擇不會有反應，因此重試到切換為止
	await expect(async () => {
		await language.selectOption('en', { timeout: 1000 });
		await expect(page.locator('html')).toHaveAttribute('lang', 'en', { timeout: 1000 });
	}).toPass({ timeout: 10_000 });
	await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute('content', 'en_US');
});
