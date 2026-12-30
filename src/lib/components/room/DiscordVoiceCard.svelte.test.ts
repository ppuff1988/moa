import { page } from '@vitest/browser/context';
import { afterEach, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import DiscordVoiceCard from './DiscordVoiceCard.svelte';

const inviteUrl = 'https://discord.gg/MoaTalk';

afterEach(() => vi.restoreAllMocks());

it('一般成員只能加入與複製；連結在新分頁開啟且不帶來源', async () => {
	render(DiscordVoiceCard, { inviteUrl, canEdit: false, isPublic: true, onsave: vi.fn() });
	const link = page.getByRole('link', { name: '加入 Discord 語音' });
	await expect.element(link).toHaveAttribute('href', inviteUrl);
	await expect.element(link).toHaveAttribute('target', '_blank');
	await expect.element(link).toHaveAttribute('rel', 'noopener noreferrer');
	expect(page.getByRole('button', { name: '更換連結' }).query()).toBeNull();
});

it('複製失敗時顯示連結文字', async () => {
	vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('denied'));
	render(DiscordVoiceCard, { inviteUrl, canEdit: false, isPublic: true, onsave: vi.fn() });
	await page.getByRole('button', { name: '複製連結' }).click();
	await expect.element(page.getByText(inviteUrl)).toBeVisible();
});

it('私人房沒有連結時只有房主看到新增按鈕，並可清空儲存', async () => {
	const onsave = vi.fn(async () => null);
	const { rerender } = render(DiscordVoiceCard, {
		inviteUrl: null,
		canEdit: false,
		isPublic: false,
		onsave
	});
	const add = page.getByRole('button', { name: '加上 Discord 連結' });
	expect(add.query()).toBeNull();
	await rerender({ canEdit: true });
	await add.click();
	await page.getByRole('button', { name: '儲存連結' }).click();
	expect(onsave).toHaveBeenCalledWith(null);
	await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
});

it('公開房不能清空；儲存失敗時保留輸入並顯示原因', async () => {
	const onsave = vi.fn(async () => '只有房主可以執行此操作');
	render(DiscordVoiceCard, { inviteUrl, canEdit: true, isPublic: true, onsave });
	await page.getByRole('button', { name: '更換連結' }).click();
	const save = page.getByRole('button', { name: '儲存連結' });
	const field = page.getByLabelText('Discord 邀請連結');
	await field.fill('');
	await expect.element(save).toBeDisabled();
	await field.fill('discord.gg/New');
	await save.click();
	await expect.element(page.getByRole('alert')).toHaveTextContent('只有房主可以執行此操作');
	await expect.element(field).toHaveValue('discord.gg/New');
});
