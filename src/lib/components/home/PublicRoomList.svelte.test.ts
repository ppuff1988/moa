import { page } from '@vitest/browser/context';
import { afterEach, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';

import '../../../app.css';
import PublicRoomList from './PublicRoomList.svelte';

const onunauthorized = vi.fn();

const room = (roomName: string, playerCount: number, hostNickname = '青禾') => ({
	roomName,
	hostNickname,
	playerCount,
	maxPlayers: 8,
	autoAssignRolesAndColors: true
});

function stubFetch(handler: (path: string) => Response | Promise<Response>) {
	const fetch = vi.fn(async (path: string) => handler(path));
	vi.stubGlobal('fetch', fetch);
	return fetch;
}

afterEach(() => {
	vi.unstubAllGlobals();
	vi.useRealTimers();
	vi.clearAllMocks();
});

it('加入失敗時說明原因並立即更新列表', async () => {
	let lists = 0;
	stubFetch((path) =>
		path === '/api/room/join'
			? Response.json({ message: '房間已滿' }, { status: 400 })
			: Response.json({ rooms: lists++ ? [room('372914', 4)] : [room('621805', 7)] })
	);
	render(PublicRoomList, { onunauthorized });
	await page.getByRole('button', { name: '加入房間 621805' }).click();
	await expect.element(page.getByRole('status')).toHaveTextContent('621805 房間已滿，已更新列表。');
	await expect.element(page.getByText('372914')).toBeVisible();
	expect(page.getByText('621805', { exact: true }).query()).toBeNull();
});

it('加入期間不能按其他房間', async () => {
	stubFetch((path) =>
		path === '/api/room/join'
			? new Promise<Response>(() => {})
			: Response.json({ rooms: [room('621805', 5), room('372914', 4)] })
	);
	render(PublicRoomList, { onunauthorized });
	await page.getByRole('button', { name: '加入房間 621805' }).click();
	await expect.element(page.getByRole('button', { name: '加入房間 372914' })).toBeDisabled();
});

it('沒有房間、載入失敗與重新載入', async () => {
	let failed = true;
	stubFetch(() => (failed ? new Response(null, { status: 500 }) : Response.json({ rooms: [] })));
	render(PublicRoomList, { onunauthorized });
	await expect.element(page.getByRole('alert')).toHaveTextContent('無法載入公開房，請稍後再試。');
	failed = false;
	await page.getByRole('button', { name: '重新載入' }).click();
	await expect.element(page.getByText('目前沒有公開房，開一間等人吧。')).toBeVisible();
});

it('登入失效時停止更新並前往登入', async () => {
	vi.useFakeTimers();
	const fetch = stubFetch(() => Response.json({ message: '未登入' }, { status: 401 }));
	render(PublicRoomList, { onunauthorized });
	await vi.waitFor(() => expect(onunauthorized).toHaveBeenCalledOnce());
	await vi.advanceTimersByTimeAsync(20000);
	expect(fetch).toHaveBeenCalledOnce();
});

it('在背景時停止更新，切回時立即更新', async () => {
	vi.useFakeTimers();
	const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
	const fetch = stubFetch(() => Response.json({ rooms: [] }));
	render(PublicRoomList, { onunauthorized });
	await vi.advanceTimersByTimeAsync(5000);
	expect(fetch).toHaveBeenCalledTimes(2);
	visibility.mockReturnValue('hidden');
	document.dispatchEvent(new Event('visibilitychange'));
	await vi.advanceTimersByTimeAsync(20000);
	expect(fetch).toHaveBeenCalledTimes(2);
	visibility.mockReturnValue('visible');
	document.dispatchEvent(new Event('visibilitychange'));
	expect(fetch).toHaveBeenCalledTimes(3);
	visibility.mockRestore();
});

it('320px 下長暱稱不會超出畫面，點選後可看全名，按鈕至少 44px', async () => {
	await page.viewport(320, 700);
	stubFetch(() => Response.json({ rooms: [room('621805', 5, 'A'.repeat(50))] }));
	const { container } = render(PublicRoomList, { onunauthorized });
	await expect.element(page.getByText('621805')).toBeVisible();
	expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(320);
	for (const button of container.querySelectorAll('button')) {
		expect(button.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
	}
	const host = container.querySelector<HTMLElement>('.host')!;
	expect(host.scrollWidth).toBeGreaterThan(host.clientWidth);
	await page.getByText('621805').click();
	expect(host.scrollWidth).toBeLessThanOrEqual(host.clientWidth);
});
