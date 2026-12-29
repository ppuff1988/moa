import { page } from '@vitest/browser/context';
import { expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import UpdatePrompt from './UpdatePrompt.svelte';

it('可以立即更新或稍後，更新中不能重複按', async () => {
	const onUpdate = vi.fn();
	const onLater = vi.fn();
	const { rerender } = render(UpdatePrompt, { updating: false, onUpdate, onLater });

	await page.getByRole('button', { name: '稍後' }).click();
	expect(onLater).toHaveBeenCalledOnce();
	await page.getByRole('button', { name: '立即更新' }).click();
	expect(onUpdate).toHaveBeenCalledOnce();

	await rerender({ updating: true, onUpdate, onLater });
	await expect.element(page.getByRole('button', { name: '更新中…' })).toBeDisabled();
});
