import { page } from '@vitest/browser/context';
import { afterEach, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';

import RoomForm from './RoomForm.svelte';

afterEach(() => vi.unstubAllGlobals());

const publicSettings = async () => {
	await page.getByRole('button', { name: '公開房' }).click();
};

it('公開房在手機上不必捲動就看得到所有設定與按鈕', async () => {
	await page.viewport(375, 667);
	const { container } = render(RoomForm, { mode: 'create', onCancel: vi.fn() });
	await publicSettings();

	const body = container.querySelector<HTMLElement>('.modal-body')!;
	expect(body.scrollHeight).toBeLessThanOrEqual(body.clientHeight);
	await expect.element(page.getByRole('button', { name: '取消' })).toBeVisible();
	await expect.element(page.getByRole('button', { name: '創建房間' })).toBeVisible();
});

it('公開房只送出類型與連結，切回私人房時恢復原本的選擇', async () => {
	const fetch = vi.fn<typeof globalThis.fetch>(async () =>
		Response.json({ message: '創建房間失敗' }, { status: 500 })
	);
	vi.stubGlobal('fetch', fetch);
	render(RoomForm, {
		mode: 'create',
		onCancel: vi.fn(),
		defaultDiscordInvite: 'https://discord.gg/Last'
	});
	await page.getByRole('button', { name: '依現場座位' }).click();
	await publicSettings();
	expect(page.getByRole('group', { name: '角色與顏色' }).query()).toBeNull();
	expect(page.getByRole('group', { name: '座位' }).query()).toBeNull();
	expect(page.getByRole('group', { name: '投票' }).query()).toBeNull();
	expect(page.getByLabelText('房間密碼').query()).toBeNull();
	await expect.element(page.getByText('已帶入上次的連結', { exact: false })).toBeVisible();
	await expect.element(page.getByText('公開房固定自動分派、線上投票、隨機座位。')).toBeVisible();

	await page.getByRole('button', { name: '創建房間' }).click();
	await expect.element(page.getByRole('alert')).toHaveTextContent('創建房間失敗');
	expect(JSON.parse(String(fetch.mock.calls[0][1]?.body))).toEqual({
		isPublic: true,
		discordInviteUrl: 'https://discord.gg/Last'
	});

	await page.getByRole('button', { name: '私人房' }).click();
	await expect
		.element(page.getByRole('button', { name: '依現場座位' }))
		.toHaveAttribute('aria-pressed', 'true');
});

it('公開房沒填連結不能送出，離開欄位後才提醒；格式錯誤以紅字取代提示', async () => {
	render(RoomForm, { mode: 'create', onCancel: vi.fn() });
	await publicSettings();
	const submit = page.getByRole('button', { name: '創建房間' });
	const invalid = page.getByText('請貼 Discord 邀請連結', { exact: false });
	await expect.element(submit).toBeDisabled();
	expect(invalid.query()).toBeNull();

	const field = page.getByLabelText('Discord 邀請連結');
	await field.click();
	await page.getByRole('button', { name: '公開房' }).click();
	await expect.element(invalid).toBeVisible();

	await field.fill('https://discord.com/channels/1/2');
	await expect.element(invalid).toBeVisible();
	expect(page.getByText('只有房內玩家看得到', { exact: false }).query()).toBeNull();
	await field.fill('discord.gg/abc');
	await expect.element(submit).toBeEnabled();
});

it('加入房間可以不填密碼，被封鎖時顯示原因', async () => {
	const fetch = vi.fn<typeof globalThis.fetch>(async () =>
		Response.json(
			{ message: '你已被房主封鎖，無法加入這個房間。', code: 'ROOM_BLOCKED' },
			{ status: 403 }
		)
	);
	vi.stubGlobal('fetch', fetch);
	render(RoomForm, { mode: 'join', onCancel: vi.fn(), initialRoomName: '621805' });
	await expect.element(page.getByPlaceholder('公開房不用填')).toBeVisible();
	await page.getByRole('button', { name: '加入房間' }).click();
	await expect
		.element(page.getByRole('alert'))
		.toHaveTextContent('你已被房主封鎖，無法加入這個房間。');
	expect(JSON.parse(String(fetch.mock.calls[0][1]?.body))).toEqual({
		roomName: '621805',
		password: ''
	});
});

it('送出選擇的設定，說明文字跟著選項改變', async () => {
	const fetch = vi.fn<typeof globalThis.fetch>(async () =>
		Response.json({ message: '創建房間失敗' }, { status: 500 })
	);
	vi.stubGlobal('fetch', fetch);
	const { container } = render(RoomForm, { mode: 'create', onCancel: vi.fn() });

	const chosen = () =>
		[...container.querySelectorAll('[aria-pressed="true"]')].map((item) => item.textContent);
	expect(chosen()).toEqual(['私人房', '自行選擇', '隨機座位', '現場投票']);

	await page.getByRole('button', { name: '自動分派' }).click();
	await page.getByRole('button', { name: '依現場座位' }).click();
	await page.getByRole('button', { name: '線上投票' }).click();
	expect(chosen()).toEqual(['私人房', '自動分派', '依現場座位', '線上投票']);
	await expect.element(page.getByText('房主先照現場座位排好，再開始遊戲。')).toBeVisible();

	await page.getByLabelText('房間密碼').fill('test123');
	await page.getByRole('button', { name: '創建房間' }).click();
	await expect.element(page.getByRole('alert')).toHaveTextContent('創建房間失敗');
	expect(JSON.parse(String(fetch.mock.calls[0][1]?.body))).toEqual({
		isPublic: false,
		discordInviteUrl: null,
		password: 'test123',
		autoAssignRolesAndColors: true,
		seatingMode: 'manual',
		onlineVotingEnabled: true
	});
});
