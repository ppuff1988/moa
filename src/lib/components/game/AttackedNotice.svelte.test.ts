import { page } from '@vitest/browser/context';
import { expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import AttackedNotice from './AttackedNotice.svelte';

it('說明被攻擊並可關閉', async () => {
	const onClose = vi.fn();
	const { rerender } = render(AttackedNotice, { isOpen: true, onClose });

	const dialog = page.getByRole('dialog', { name: '你被攻擊了' });
	await expect.element(dialog).toBeVisible();
	await page.getByRole('button', { name: '我知道了' }).click();
	expect(onClose).toHaveBeenCalledOnce();

	await rerender({ isOpen: false, onClose });
	await expect.element(dialog).not.toBeInTheDocument();
});
