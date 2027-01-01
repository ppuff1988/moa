import type { RematchState } from '$lib/types/rematch';
import { page } from '@vitest/browser/context';
import { afterEach, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import '../../../app.css';
import RematchPanel from './RematchPanel.svelte';

afterEach(() => vi.unstubAllGlobals());

function serve(
	state: RematchState,
	joined: () => Response = () => Response.json({ roomName: '8888' })
) {
	const fetchMock = vi.fn(async (_url: string, options?: RequestInit) =>
		options?.method === 'POST' ? joined() : Response.json(state)
	);
	vi.stubGlobal('fetch', fetchMock);
	return fetchMock;
}

it('房主開新局後進入原房號的等候畫面', async () => {
	const fetchMock = serve({ status: 'none', canCreate: true, roomName: '8888' });
	const onjoined = vi.fn();
	const screen = render(RematchPanel, { roomName: '8888', onjoined, onarchived: vi.fn() });
	await screen.getByRole('button', { name: '再玩一局', exact: true }).click();
	await expect.poll(() => onjoined.mock.calls).toEqual([['8888']]);
	expect(fetchMock).toHaveBeenCalledWith(
		'/api/room/8888/rematch',
		expect.objectContaining({ method: 'POST' })
	);
});

it('其他人在房主開新局之前沒有按鈕，只看得到要等誰', async () => {
	serve({ status: 'none', canCreate: false, roomName: '8888' });
	const screen = render(RematchPanel, {
		roomName: '8888',
		onjoined: vi.fn(),
		onarchived: vi.fn()
	});
	await expect.element(screen.getByRole('status')).toBeVisible();
	await expect.element(screen.getByRole('button')).not.toBeInTheDocument();
});

it('新的一局開好後可以加入，並通知這一局已改名', async () => {
	serve({ status: 'open', canCreate: false, roomName: '8888~a1b2c3d4' });
	const onarchived = vi.fn();
	const screen = render(RematchPanel, { roomName: '8888', onjoined: vi.fn(), onarchived });
	const join = screen.getByRole('button', { name: '加入下一局', exact: true });
	await expect.element(join).toBeVisible();
	expect(onarchived).toHaveBeenCalledWith('8888~a1b2c3d4');
	for (const width of [320, 375, 390, 430]) {
		await page.viewport(width, 700);
		expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width);
		expect(join.element().getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
	}
});

it('加入失敗時留在結算畫面，可以再按一次', async () => {
	serve({ status: 'open', canCreate: false, roomName: '8888' }, () =>
		Response.json({ message: '房間已滿' }, { status: 409 })
	);
	const onjoined = vi.fn();
	const screen = render(RematchPanel, { roomName: '8888', onjoined, onarchived: vi.fn() });
	const join = screen.getByRole('button', { name: '加入下一局', exact: true });
	await join.click();
	await expect.element(join).toBeEnabled();
	expect(onjoined).not.toHaveBeenCalled();
});

it('下一局已經開始就不能再加入', async () => {
	serve({ status: 'closed', canCreate: false, roomName: '8888' });
	const screen = render(RematchPanel, {
		roomName: '8888',
		onjoined: vi.fn(),
		onarchived: vi.fn()
	});
	await expect.element(screen.getByRole('status')).toBeVisible();
	await expect.element(screen.getByRole('button')).not.toBeInTheDocument();
});
