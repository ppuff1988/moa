import { page } from '@vitest/browser/context';
import { afterEach, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';

import RoomForm from './RoomForm.svelte';

afterEach(() => vi.unstubAllGlobals());

it('手機上不必捲動就看得到所有設定與按鈕', async () => {
	await page.viewport(375, 667);
	const { container } = render(RoomForm, { mode: 'create', onCancel: vi.fn() });

	const body = container.querySelector<HTMLElement>('.modal-body')!;
	expect(body.scrollHeight).toBeLessThanOrEqual(body.clientHeight);
	await expect.element(page.getByRole('button', { name: '取消' })).toBeVisible();
	await expect.element(page.getByRole('button', { name: '創建房間' })).toBeVisible();
});

it('送出選擇的設定，說明文字跟著選項改變', async () => {
	const fetch = vi.fn<typeof globalThis.fetch>(async () =>
		Response.json({ message: '創建房間失敗' }, { status: 500 })
	);
	vi.stubGlobal('fetch', fetch);
	const { container } = render(RoomForm, { mode: 'create', onCancel: vi.fn() });

	const chosen = () =>
		[...container.querySelectorAll('[aria-pressed="true"]')].map((item) => item.textContent);
	expect(chosen()).toEqual(['自行選擇', '隨機座位', '現場投票']);

	await page.getByRole('button', { name: '自動分派' }).click();
	await page.getByRole('button', { name: '依現場座位' }).click();
	await page.getByRole('button', { name: '線上投票' }).click();
	expect(chosen()).toEqual(['自動分派', '依現場座位', '線上投票']);
	await expect.element(page.getByText('房主先照現場座位排好，再開始遊戲。')).toBeVisible();

	await page.getByLabelText('房間密碼').fill('test123');
	await page.getByRole('button', { name: '創建房間' }).click();
	await expect.element(page.getByRole('alert')).toHaveTextContent('創建房間失敗');
	expect(JSON.parse(String(fetch.mock.calls[0][1]?.body))).toEqual({
		password: 'test123',
		autoAssignRolesAndColors: true,
		seatingMode: 'manual',
		onlineVotingEnabled: true
	});
});
