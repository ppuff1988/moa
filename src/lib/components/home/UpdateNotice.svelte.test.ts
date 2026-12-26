import { page } from '@vitest/browser/context';
import { beforeEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';

import { latestUpdate } from '$lib/content/updates';
import UpdateNotice from './UpdateNotice.svelte';

describe('UpdateNotice', () => {
	beforeEach(() => {
		document.cookie = 'moa_seen_update=; path=/; max-age=0';
	});

	it('顯示最新版本的重點，並可前往完整公告', async () => {
		render(UpdateNotice);

		await expect.element(page.getByText(`v${latestUpdate.version}`)).toBeVisible();
		await expect.element(page.getByText(latestUpdate.items['zh-TW'][0])).toBeVisible();
		await expect
			.element(page.getByRole('link', { name: '查看更新內容' }))
			.toHaveAttribute('href', '/updates');
	});

	it('關閉後消失並記住版本，關閉按鈕至少 44px', async () => {
		render(UpdateNotice);

		const close = page.getByRole('button', { name: '關閉更新公告' });
		const { width, height } = close.element().getBoundingClientRect();
		expect(width).toBeGreaterThanOrEqual(44);
		expect(height).toBeGreaterThanOrEqual(44);

		await close.click();
		await expect.element(close).not.toBeInTheDocument();
		expect(document.cookie).toContain(`moa_seen_update=${latestUpdate.version}`);
	});
});
