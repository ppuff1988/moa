const INVITE_PATH = /^\/join\/[0-9A-Za-z]+$/;
const ROOM_PATH = /^\/room\/[^/?#\\]+(?:\/(?:lobby|game))?$/;

/** 登入後只能回到站內的房間頁或邀請連結；其他值一律回首頁，避免被導向外部網站。 */
export function getReturnPath(value: string | null | undefined): string {
	return value && (ROOM_PATH.test(value) || INVITE_PATH.test(value)) ? value : '/';
}

/** 需要登入時的登入頁網址，登入後會回到原本的房間。 */
export function getLoginPath(returnPath: string): string {
	return getReturnPath(returnPath) === '/'
		? '/auth/login'
		: `/auth/login?redirectTo=${encodeURIComponent(returnPath)}`;
}
