const INVITE_PATH = /^\/join\//;

/**
 * 網址本身就是密鑰：重設密碼的 token，以及等同房間密碼的邀請代碼（登入、註冊頁會帶在 redirectTo）。
 * 這類頁面不可載入會回報網址的第三方程式。
 */
export function hasUrlSecret({ pathname, searchParams }: URL): boolean {
	return (
		pathname === '/auth/reset-password' ||
		INVITE_PATH.test(pathname) ||
		INVITE_PATH.test(searchParams.get('redirectTo') ?? '')
	);
}
