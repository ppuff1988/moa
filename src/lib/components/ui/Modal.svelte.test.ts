import { page, userEvent } from '@vitest/browser/context';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';

import '../../../app.css';
import HeaderActions from '../shared/HeaderActions.svelte';
import ConfirmModal from './ConfirmModal.svelte';

const leaveButton = () => page.getByRole('button', { name: '離開房間' });
const dialog = () => page.getByRole('dialog', { name: '確認離開' });

async function openWithKeyboard() {
	render(HeaderActions, { roomName: '測試房', gameStatus: 'waiting' });
	const trigger = leaveButton().element() as HTMLElement;
	trigger.focus();
	await userEvent.keyboard('{Enter}');
	await expect.element(dialog()).toBeVisible();
	return trigger;
}

describe('Modal 鍵盤操作', () => {
	it('開啟離房確認時移入焦點，Tab 不會移到背景的按鈕', async () => {
		const trigger = await openWithKeyboard();
		const element = dialog().element();
		expect(element.contains(document.activeElement)).toBe(true);

		const focused = new Set<Element | null>();
		for (let index = 0; index < 8; index += 1) {
			await userEvent.keyboard('{Tab}');
			focused.add(document.activeElement);
			expect(document.activeElement).not.toBe(trigger);
			// 原生 dialog 走完一圈時可能先停在瀏覽器本身，此時 activeElement 是 body
			expect(
				element.contains(document.activeElement) || document.activeElement === document.body
			).toBe(true);
		}
		expect(focused).toContain(page.getByRole('button', { name: '取消' }).element());
	});

	it('Escape 取消並將焦點還給開啟它的按鈕，之後可再次開啟', async () => {
		const trigger = await openWithKeyboard();

		for (let round = 0; round < 2; round += 1) {
			await userEvent.keyboard('{Escape}');
			await expect.element(dialog()).not.toBeInTheDocument();
			expect(document.activeElement).toBe(trigger);

			await userEvent.keyboard('{Enter}');
			await expect.element(dialog()).toBeVisible();
		}
	});

	it('取消與點擊背景各只通知一次，點擊內容不會關閉', async () => {
		const onCancel = vi.fn();
		const { rerender } = render(ConfirmModal, {
			isOpen: true,
			title: '確認',
			message: '內容',
			onCancel
		});
		const element = page.getByRole('dialog', { name: '確認' }).element() as HTMLElement;

		await page.getByText('內容').click();
		expect(onCancel).not.toHaveBeenCalled();

		element.click();
		expect(onCancel).toHaveBeenCalledOnce();
		await rerender({ isOpen: false });
		await expect.element(page.getByText('內容')).not.toBeInTheDocument();
		expect(onCancel).toHaveBeenCalledOnce();
	});

	it('關閉按鈕至少 44px', async () => {
		render(ConfirmModal, { isOpen: true, title: '確認', message: '內容' });
		const { width, height } = page
			.getByRole('button', { name: '關閉' })
			.element()
			.getBoundingClientRect();
		expect(width).toBeGreaterThanOrEqual(44);
		expect(height).toBeGreaterThanOrEqual(44);
	});
});

it('彈出視窗開啟時後面的頁面不能捲動，關閉後恢復', async () => {
	const scrolling = () => getComputedStyle(document.documentElement).overflowY;
	const screen = render(ConfirmModal, { isOpen: false, message: '內容' } as never);
	expect(scrolling()).toBe('auto');

	await screen.rerender({ isOpen: true });
	await expect.poll(scrolling).toBe('hidden');

	await screen.rerender({ isOpen: false });
	await expect.poll(scrolling).toBe('auto');
});
