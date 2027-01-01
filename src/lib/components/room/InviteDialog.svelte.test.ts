import { page } from '@vitest/browser/context';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import InviteDialog from './InviteDialog.svelte';

const url = `${location.origin}/join/k7Qm2xVdP4sT`;
const respond = (body: unknown, status = 200) =>
	vi.fn(async () => new Response(JSON.stringify(body), { status }));
const define = (name: 'share' | 'clipboard', value: unknown) =>
	Object.defineProperty(navigator, name, { configurable: true, value });
const open = () => render(InviteDialog, { roomName: '669208', playerCount: 3, onClose: vi.fn() });

beforeEach(async () => {
	await page.viewport(320, 700);
	vi.stubGlobal('fetch', respond({ code: 'k7Qm2xVdP4sT' }));
});
afterEach(() => {
	vi.unstubAllGlobals();
	Reflect.deleteProperty(navigator, 'share');
	Reflect.deleteProperty(navigator, 'clipboard');
});

it('用系統分享選單傳送連結，自行關閉選單不算錯誤', async () => {
	const share = vi.fn().mockRejectedValue(new DOMException('', 'AbortError'));
	define('share', share);
	open();
	await expect.element(page.getByLabelText('邀請連結')).toHaveValue(url);
	await page.getByRole('button', { name: '分享連結' }).click();
	expect(share).toHaveBeenCalledWith(expect.objectContaining({ url }));
	expect(document.querySelector('[role="alert"]')).toBeNull();
	expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(320);
});

it('不支援分享時只留下複製；無法複製時選取連結', async () => {
	define('share', undefined);
	const writeText = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error());
	define('clipboard', { writeText });
	open();
	await expect.element(page.getByLabelText('邀請連結')).toHaveValue(url);
	expect(page.getByRole('button', { name: '分享連結' }).query()).toBeNull();

	await page.getByRole('button', { name: '複製連結' }).click();
	expect(writeText).toHaveBeenCalledWith(url);
	await expect.element(page.getByText('已複製，貼給朋友吧')).toBeVisible();

	await page.getByRole('button', { name: '已複製' }).click();
	await expect.element(page.getByRole('alert')).toHaveTextContent('請長按上方連結');
});

it('載入失敗可以重試', async () => {
	vi.stubGlobal('fetch', respond({ message: '只能在等待階段執行此操作' }, 400));
	open();
	await expect.element(page.getByRole('alert')).toHaveTextContent('只能在等待階段');
	vi.stubGlobal('fetch', respond({ code: 'k7Qm2xVdP4sT' }));
	await page.getByRole('button', { name: '再試一次' }).click();
	await expect.element(page.getByLabelText('邀請連結')).toHaveValue(url);
});
