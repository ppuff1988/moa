import { page } from '@vitest/browser/context';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { get } from 'svelte/store';
import { notifications } from '$lib/stores/notifications';
import EndGameControl from './EndGameControl.svelte';

let canEndGame: boolean;
let endResponse: () => Response;

beforeEach(() => {
	canEndGame = true;
	notifications.set([]);
	vi.stubGlobal(
		'fetch',
		vi.fn(async (path: string) =>
			path.endsWith('/end') ? endResponse() : Response.json({ canEndGame })
		)
	);
});
afterEach(() => vi.unstubAllGlobals());

const openButton = page.getByRole('button', { name: '結束這局' });

it('不能結束時不顯示按鈕', async () => {
	canEndGame = false;
	render(EndGameControl, { roomName: '621805', onended: vi.fn() });
	await vi.waitFor(() => expect(fetch).toHaveBeenCalled());
	expect(openButton.query()).toBeNull();
});

it('確認視窗開啟後，玩家回來也不會關掉視窗', async () => {
	const onended = vi.fn();
	const { component } = render(EndGameControl, { roomName: '621805', onended });
	await openButton.click();
	canEndGame = false;
	await (component as unknown as { refresh: () => Promise<void> }).refresh();
	const dialog = page.getByRole('dialog', { name: '確定結束這局？' });
	await expect.element(dialog).toBeVisible();

	endResponse = () =>
		Response.json({ message: '玩家已回來，本局繼續', code: 'END_NOT_ALLOWED' }, { status: 409 });
	await dialog.getByRole('button', { name: '結束這局' }).click();
	await vi.waitFor(() =>
		expect(get(notifications)).toMatchObject([{ message: '玩家已回來，本局繼續', type: 'info' }])
	);
	expect(onended).not.toHaveBeenCalled();
});

it.each([
	['成功結束', () => Response.json({ message: '本局已結束，不計勝場。' })],
	['別人已先結束', () => Response.json({ code: 'GAME_ENDED' }, { status: 409 })]
])('%s時離開遊戲', async (_name, response) => {
	const onended = vi.fn();
	endResponse = response;
	render(EndGameControl, { roomName: '621805', onended });
	await openButton.click();
	await page.getByRole('dialog').getByRole('button', { name: '結束這局' }).click();
	await vi.waitFor(() => expect(onended).toHaveBeenCalledOnce());
});
