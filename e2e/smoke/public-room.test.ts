import { expect, test } from '@playwright/test';
import { cleanupRoom, createSmokeUser, loginThroughApi, seedSmokeUsers } from './fixtures';

const INVITE = 'https://discord.gg/SmokeTest';

test('公開房可從首頁直接加入，房內成員看得到 Discord 連結', async ({ browser, request }) => {
	const host = createSmokeUser('public-host');
	const guest = createSmokeUser('public-guest');
	await seedSmokeUsers(request, [host, guest]);
	const hostPage = await (await browser.newContext()).newPage();
	const guestPage = await (await browser.newContext()).newPage();
	let roomName: string | undefined;

	try {
		await loginThroughApi(hostPage, host);
		await expect(async () => {
			await hostPage.getByRole('button', { name: '創建房間' }).click();
			await expect(hostPage.locator('.room-form')).toBeVisible({ timeout: 1000 });
		}).toPass({ timeout: 5000 });
		await hostPage.getByRole('button', { name: '公開房', exact: true }).click();
		await hostPage.getByLabel('Discord 邀請連結').fill(INVITE);
		await hostPage.locator('.room-form').getByRole('button', { name: '創建房間' }).click();
		await expect(hostPage).toHaveURL(/\/room\/[^/]+\/lobby$/);
		roomName = new URL(hostPage.url()).pathname.split('/')[2];
		// 房主連上即時服務後才會出現在列表
		await expect(hostPage.getByTestId('players-section')).toContainText(host.nickname);

		await loginThroughApi(guestPage, guest);
		await guestPage.getByRole('button', { name: `加入房間 ${roomName}` }).click();
		await expect(guestPage).toHaveURL(new RegExp(`/room/${roomName}/lobby$`));
		await expect(guestPage.getByRole('link', { name: '加入 Discord 語音' })).toHaveAttribute(
			'href',
			INVITE
		);
		await expect(hostPage.getByTestId('players-section')).toContainText(guest.nickname);
	} finally {
		await cleanupRoom(guestPage, roomName);
		await cleanupRoom(hostPage, roomName);
		await guestPage.context().close();
		await hostPage.context().close();
	}
});
