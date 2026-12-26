import { page } from '@vitest/browser/context';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';

import '../../../app.css';
import LanguageSwitcherHarness from './__tests__/LanguageSwitcherHarness.svelte';

describe('LanguageSwitcher', () => {
	it('切換後文字直接更新，輸入中的內容與元件都保留', async () => {
		const onChange = vi.fn();
		render(LanguageSwitcherHarness, { onChange });

		const draft = page.getByRole('textbox');
		await draft.fill('還沒儲存的筆記');
		const element = draft.element();

		await page.getByRole('combobox', { name: '語言' }).selectOptions('简体中文');

		await expect.element(page.getByRole('button', { name: '关闭' })).toBeVisible();
		await expect.element(page.getByText('邮箱或密码错误')).toBeVisible();
		await expect.element(draft).toHaveValue('還沒儲存的筆記');
		expect(draft.element()).toBe(element);
		expect(onChange).toHaveBeenCalledExactlyOnceWith('zh-CN');

		await page.getByRole('combobox', { name: '语言' }).selectOptions('繁體中文');
		await expect.element(page.getByRole('button', { name: '關閉' })).toBeVisible();
	});

	it('觸控範圍至少 44px，並以各語言自己的名稱列出', async () => {
		render(LanguageSwitcherHarness);

		const select = page.getByRole('combobox', { name: '語言' }).element();
		const { width, height } = select.closest('label')!.getBoundingClientRect();
		const options = [...select.querySelectorAll('option')].map((option) => option.textContent);

		expect(width).toBeGreaterThanOrEqual(44);
		expect(height).toBeGreaterThanOrEqual(44);
		expect(options).toEqual(['繁體中文', '简体中文', 'English']);
	});

	it('選完語言後不顯示全站輸入欄位的紅色光暈', async () => {
		render(LanguageSwitcherHarness);

		const combobox = page.getByRole('combobox', { name: '語言' });
		await expect.element(combobox).toBeEnabled();
		const select = combobox.element() as HTMLSelectElement;
		select.focus();

		expect(document.activeElement).toBe(select);
		// 全站樣式有過場動畫，等動畫結束再比對
		await Promise.all(select.getAnimations().map((animation) => animation.finished));
		expect(getComputedStyle(select).boxShadow).toBe('none');
	});

	it.runIf(CSS.supports('appearance', 'base-select'))(
		'展開後使用網站樣式，每個選項至少 44px 且不超出畫面',
		async () => {
			render(LanguageSwitcherHarness);

			const combobox = page.getByRole('combobox', { name: '語言' });
			await expect.element(combobox).toBeEnabled();
			await combobox.click();

			const select = combobox.element();
			expect(getComputedStyle(select, '::picker(select)').backgroundColor).not.toBe(
				'rgb(255, 255, 255)'
			);
			for (const option of select.querySelectorAll('option')) {
				const { left, right, height } = option.getBoundingClientRect();
				expect(height).toBeGreaterThanOrEqual(44);
				expect(left).toBeGreaterThanOrEqual(0);
				expect(right).toBeLessThanOrEqual(window.innerWidth);
			}
		}
	);
});
