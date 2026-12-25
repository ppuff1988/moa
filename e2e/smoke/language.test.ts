import { expect, test } from '@playwright/test';
import { switchLanguage } from '../helpers';
import {
	cleanupRoom,
	createRoomThroughUi,
	createSmokeUser,
	joinRoomThroughUi,
	loginThroughApi,
	seedSmokeUsers
} from './fixtures';

test('同一房間的玩家可使用不同語言，切換後不重新載入並持續同步', async ({ browser, request }) => {
	const [host, guest, late] = ['host', 'guest', 'late'].map((label) =>
		createSmokeUser(`language-${label}`)
	);
	await seedSmokeUsers(request, [host, guest, late]);

	const contexts = await Promise.all([host, guest, late].map(() => browser.newContext()));
	const [hostPage, guestPage, latePage] = await Promise.all(
		contexts.map((context) => context.newPage())
	);
	let roomName: string | undefined;

	try {
		await loginThroughApi(hostPage, host);
		await loginThroughApi(guestPage, guest);
		await loginThroughApi(latePage, late);
		roomName = await createRoomThroughUi(hostPage);
		await joinRoomThroughUi(guestPage, roomName);
		await expect(hostPage.getByTestId('players-section')).toContainText(guest.nickname);

		let reconnected = false;
		guestPage.on('websocket', () => (reconnected = true));
		await switchLanguage(guestPage, '简体中文');
		await expect(guestPage.getByRole('button', { name: '离开房间' })).toBeVisible();
		await expect(guestPage.getByTestId('players-section')).toContainText(host.nickname);
		await expect(guestPage).toHaveTitle(/^游戏大厅/);

		// 只影響自己，房主仍是繁體中文
		await expect(hostPage.getByRole('button', { name: '離開房間' })).toBeVisible();

		// 切換後仍收到即時更新，且沿用原本的連線
		await joinRoomThroughUi(latePage, roomName);
		await expect(guestPage.getByTestId('players-section')).toContainText(late.nickname);
		expect(reconnected).toBe(false);

		// 第三位玩家使用英文，同一房間三種語言並存
		await switchLanguage(latePage, 'English');
		await expect(latePage.getByRole('button', { name: 'Leave room' })).toBeVisible();
		await expect(latePage.getByTestId('players-section')).toContainText(host.nickname);
		await expect(latePage).toHaveTitle(/^Lobby/);
		await expect(guestPage.getByRole('button', { name: '离开房间' })).toBeVisible();

		// 重新整理後保留語言，伺服器直接輸出簡體中文
		await guestPage.reload();
		await expect(guestPage.getByRole('button', { name: '离开房间' })).toBeVisible();
		const home = await guestPage.request.get('/terms');
		expect(await home.text()).toContain('用户条款');
		const englishTerms = await latePage.request.get('/terms');
		expect(await englishTerms.text()).toContain('Terms of Use');
	} finally {
		await cleanupRoom(latePage, roomName);
		await cleanupRoom(guestPage, roomName);
		await cleanupRoom(hostPage, roomName);
		await Promise.all(contexts.map((context) => context.close()));
	}
});
