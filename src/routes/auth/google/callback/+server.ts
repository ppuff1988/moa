import type { User } from '$lib/server/db/schema';
import { signInWithGoogle, type GoogleUser } from '$lib/server/google-account';
import { google, lucia } from '$lib/server/lucia';
import { getReturnPath } from '$lib/utils/returnPath';
import { json, redirect } from '@sveltejs/kit';
import { OAuth2RequestError } from 'arctic';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ url, cookies }) => {
	const code = url.searchParams.get('code');
	const state = url.searchParams.get('state');
	const storedState = cookies.get('google_oauth_state');
	const storedCodeVerifier = cookies.get('google_oauth_code_verifier');
	const returnPath = getReturnPath(cookies.get('login_return_path'));
	cookies.delete('login_return_path', {
		path: '/',
		secure: true,
		httpOnly: true,
		sameSite: 'none'
	});

	// 驗證 state 和 code
	if (!code || !state || !storedState || state !== storedState || !storedCodeVerifier) {
		// 清理可能存在的 cookies - 使用與設定時相同的參數
		cookies.delete('google_oauth_state', {
			path: '/',
			secure: true,
			httpOnly: true,
			sameSite: 'none'
		});
		cookies.delete('google_oauth_code_verifier', {
			path: '/',
			secure: true,
			httpOnly: true,
			sameSite: 'none'
		});

		// 重定向到友好的錯誤頁面
		throw redirect(302, '/auth/oauth-error');
	}

	// 立即清除 OAuth cookies 以防止重複使用 - 使用與設定時相同的參數
	cookies.delete('google_oauth_state', {
		path: '/',
		secure: true,
		httpOnly: true,
		sameSite: 'none'
	});
	cookies.delete('google_oauth_code_verifier', {
		path: '/',
		secure: true,
		httpOnly: true,
		sameSite: 'none'
	});

	// 檢查是否需要返回 JWT（用於 API 客戶端）
	const returnJwt = url.searchParams.get('return_jwt') === 'true';

	let loggedInUser: User | null = null;

	try {
		// 使用授權碼換取 access token
		const tokens = await google.validateAuthorizationCode(code, storedCodeVerifier);

		// 使用 access token 獲取用戶資訊
		const response = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
			headers: {
				Authorization: `Bearer ${tokens.accessToken()}`
			}
		});

		const googleUser: GoogleUser = await response.json();

		loggedInUser = await signInWithGoogle(googleUser);

		if (loggedInUser) {
			const session = await lucia.createSession(String(loggedInUser.id), {});
			const sessionCookie = lucia.createSessionCookie(session.id);
			cookies.set(sessionCookie.name, sessionCookie.value, {
				...sessionCookie.attributes,
				path: '/'
			});
		}

		// 如果請求返回 JWT，直接生成並返回 JSON（用於 API 客戶端）
		if (returnJwt && loggedInUser) {
			const { generateUserJWT } = await import('$lib/server/auth');
			const token = generateUserJWT(loggedInUser);

			return json({
				success: true,
				message: '登入成功',
				data: {
					token,
					user: {
						id: loggedInUser.id,
						email: loggedInUser.email,
						nickname: loggedInUser.nickname
					}
				}
			});
		}

		// 瀏覽器正常登入流程：Lucia session 已建立，回到原本的房間或首頁
		if (loggedInUser) {
			throw redirect(302, returnPath);
		}

		// 如果沒有用戶信息，重定向到錯誤頁面
		throw redirect(302, '/auth/oauth-error');
	} catch (e) {
		// 檢查是否是 SvelteKit 的 redirect
		// redirect() 拋出的對象有 status 和 location 屬性
		if (e && typeof e === 'object' && 'status' in e && 'location' in e) {
			// 這是正常的 redirect，直接重新拋出
			throw e;
		}

		// 檢查是否是 Response 對象
		if (e instanceof Response) {
			throw e;
		}

		// OAuth2RequestError 是預期的錯誤類型
		if (e instanceof OAuth2RequestError) {
			return new Response(null, {
				status: 400,
				statusText: 'OAuth request error'
			});
		}

		// 其他真正的錯誤
		return new Response(null, {
			status: 500,
			statusText: 'Internal server error'
		});
	}
};
