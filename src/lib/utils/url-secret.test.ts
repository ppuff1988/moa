import { describe, expect, it } from 'vitest';
import { hasUrlSecret } from './url-secret';

const check = (path: string) => hasUrlSecret(new URL(path, 'https://example.test'));

describe('hasUrlSecret', () => {
	it.each([
		'/auth/reset-password?token=abc',
		'/join/Ab12Cd34Ef56',
		'/auth/login?redirectTo=%2Fjoin%2FAb12Cd34Ef56',
		'/auth/register?redirectTo=/join/Ab12Cd34Ef56'
	])('%s 的網址含有密鑰', (path) => expect(check(path)).toBe(true));

	it.each([
		'/',
		'/auth/login',
		'/auth/login?redirectTo=%2Froom%2F123456%2Flobby',
		'/auth/forgot-password',
		'/room/123456/game'
	])('%s 可以載入分析工具', (path) => expect(check(path)).toBe(false));
});
