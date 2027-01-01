import { expect, test } from '@playwright/test';
import {
	cleanupRoom,
	createRoomThroughUi,
	createSmokeUser,
	joinRoomThroughUi,
	leaveRoomThroughUi,
	loginThroughApi,
	seedSmokeUsers
} from './fixtures';

test('登入玩家可建立房間並成為房主', async ({ page, request }) => {
	const host = createSmokeUser('create-host');
	await seedSmokeUsers(request, [host]);
	await loginThroughApi(page, host);

	let roomName: string | undefined;
	try {
		roomName = await createRoomThroughUi(page);
		await expect(page.locator('.room-number')).toHaveText(roomName);
		await expect(page.getByTestId('players-section')).toContainText(host.nickname);
		await expect(page.locator('.host-badge')).toBeVisible();
	} finally {
		await cleanupRoom(page, roomName);
	}
});

test('第二位玩家加入後雙方名單即時同步', async ({ browser, request }) => {
	const host = createSmokeUser('join-host');
	const guest = createSmokeUser('join-guest');
	await seedSmokeUsers(request, [host, guest]);

	const hostContext = await browser.newContext();
	const guestContext = await browser.newContext();
	const hostPage = await hostContext.newPage();
	const guestPage = await guestContext.newPage();
	let roomName: string | undefined;

	try {
		await loginThroughApi(hostPage, host);
		await loginThroughApi(guestPage, guest);
		roomName = await createRoomThroughUi(hostPage);
		await joinRoomThroughUi(guestPage, roomName);

		await expect(hostPage.getByTestId('players-section')).toContainText(guest.nickname);
		await expect(guestPage.getByTestId('players-section')).toContainText(host.nickname);
		await expect(guestPage.getByTestId('players-section')).toContainText(guest.nickname);
	} finally {
		await cleanupRoom(guestPage, roomName);
		await cleanupRoom(hostPage, roomName);
		await guestContext.close();
		await hostContext.close();
	}
});

test('玩家離開後房主名單即時移除該玩家', async ({ browser, request }) => {
	const host = createSmokeUser('leave-host');
	const guest = createSmokeUser('leave-guest');
	await seedSmokeUsers(request, [host, guest]);

	const hostContext = await browser.newContext();
	const guestContext = await browser.newContext();
	const hostPage = await hostContext.newPage();
	const guestPage = await guestContext.newPage();
	let roomName: string | undefined;

	try {
		await loginThroughApi(hostPage, host);
		await loginThroughApi(guestPage, guest);
		roomName = await createRoomThroughUi(hostPage);
		await joinRoomThroughUi(guestPage, roomName);
		await expect(hostPage.getByTestId('players-section')).toContainText(guest.nickname);

		await leaveRoomThroughUi(guestPage, roomName);
		await expect(hostPage.getByTestId('players-section')).not.toContainText(guest.nickname);
	} finally {
		await cleanupRoom(guestPage, roomName);
		await cleanupRoom(hostPage, roomName);
		await guestContext.close();
		await hostContext.close();
	}
});

test('未登入開啟房間網址，登入後回到原本的房間', async ({ page, request }) => {
	const host = createSmokeUser('return-host');
	await seedSmokeUsers(request, [host]);
	await loginThroughApi(page, host);

	let roomName: string | undefined;
	try {
		roomName = await createRoomThroughUi(page);
		await page.context().clearCookies();
		await page.goto(`/room/${roomName}/lobby`);
		await expect(page).toHaveURL(/\/auth\/login\?redirectTo=/);
		await expect(page.locator('.google-btn')).toHaveAttribute('href', /redirectTo=%2Froom%2F/);

		await expect(page.locator('form[data-hydrated="true"]')).toBeVisible();
		await page.locator('#email').fill(host.email);
		await page.locator('#password').fill(host.password);
		await page.locator('button[type="submit"]').click();
		await expect(page).toHaveURL(new RegExp(`/room/${roomName}/lobby$`));
		await expect(page.getByTestId('lobby-container')).toBeVisible();
	} finally {
		await cleanupRoom(page, roomName);
	}
});

test('房主移出玩家前要先確認', async ({ browser, request }) => {
	const host = createSmokeUser('kick-host');
	const guest = createSmokeUser('kick-guest');
	await seedSmokeUsers(request, [host, guest]);

	const hostContext = await browser.newContext();
	const guestContext = await browser.newContext();
	const hostPage = await hostContext.newPage();
	const guestPage = await guestContext.newPage();
	let roomName: string | undefined;

	try {
		await loginThroughApi(hostPage, host);
		await loginThroughApi(guestPage, guest);
		roomName = await createRoomThroughUi(hostPage);
		await joinRoomThroughUi(guestPage, roomName);

		const kick = hostPage.getByRole('button', { name: '踢出玩家' });
		const dialog = hostPage.getByRole('dialog', { name: '踢出玩家' });
		await kick.click();
		await expect(dialog).toContainText(guest.nickname);
		await dialog.getByRole('button', { name: '取消' }).click();
		await expect(hostPage.getByTestId('player-item')).toHaveCount(2);

		await kick.click();
		await dialog.getByRole('button', { name: '移出房間' }).click();
		await expect(hostPage.getByTestId('player-item')).toHaveCount(1);
	} finally {
		await cleanupRoom(guestPage, roomName);
		await cleanupRoom(hostPage, roomName);
		await guestContext.close();
		await hostContext.close();
	}
});

test('還沒加入的人開啟房間連結，會看到已填好房號的加入視窗', async ({ browser, request }) => {
	const host = createSmokeUser('invite-host');
	const guest = createSmokeUser('invite-guest');
	await seedSmokeUsers(request, [host, guest]);

	const hostContext = await browser.newContext();
	const guestContext = await browser.newContext();
	const hostPage = await hostContext.newPage();
	const guestPage = await guestContext.newPage();
	let roomName: string | undefined;

	try {
		await loginThroughApi(hostPage, host);
		await loginThroughApi(guestPage, guest);
		roomName = await createRoomThroughUi(hostPage);

		await guestPage.goto(`/room/${roomName}/lobby`);
		await expect(guestPage.locator('#roomName')).toHaveValue(roomName);
		await expect(guestPage).toHaveURL('/');
		await guestPage.locator('#roomPassword').fill('smoke-room');
		await guestPage.locator('.room-form').getByRole('button', { name: '加入房間' }).click();
		await expect(guestPage).toHaveURL(new RegExp(`/room/${roomName}/lobby$`));
	} finally {
		await cleanupRoom(guestPage, roomName);
		await cleanupRoom(hostPage, roomName);
		await guestContext.close();
		await hostContext.close();
	}
});

test('未登入的人開啟邀請連結，登入後免密碼直接進入房間', async ({ browser, request }) => {
	const host = createSmokeUser('link-host');
	const guest = createSmokeUser('link-guest');
	await seedSmokeUsers(request, [host, guest]);

	const hostContext = await browser.newContext();
	const guestContext = await browser.newContext();
	const hostPage = await hostContext.newPage();
	const guestPage = await guestContext.newPage();
	let roomName: string | undefined;

	try {
		await loginThroughApi(hostPage, host);
		roomName = await createRoomThroughUi(hostPage);
		await hostPage.getByRole('button', { name: '邀請朋友' }).click();
		const link = hostPage.getByLabel('邀請連結');
		await expect(link).toHaveValue(/\/join\/[0-9A-Za-z]{12}$/);

		await guestPage.goto(new URL(await link.inputValue()).pathname);
		await expect(guestPage).toHaveURL(/\/auth\/login\?redirectTo=/);
		await expect(guestPage.getByTestId('invite-notice')).toContainText(roomName);
		await expect(guestPage.locator('form[data-hydrated="true"]')).toBeVisible();
		await guestPage.locator('#email').fill(guest.email);
		await guestPage.locator('#password').fill(guest.password);
		await guestPage.locator('.submit-btn').click();

		await expect(guestPage).toHaveURL(new RegExp(`/room/${roomName}/lobby$`));
		await expect(guestPage.getByTestId('player-item')).toHaveCount(2);
	} finally {
		await cleanupRoom(guestPage, roomName);
		await cleanupRoom(hostPage, roomName);
		await guestContext.close();
		await hostContext.close();
	}
});
