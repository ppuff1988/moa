import { describe, expect, it } from 'vitest';
import { getLoginPath, getReturnPath } from './returnPath';

describe('getReturnPath', () => {
	it.each(['/room/123456', '/room/123456/lobby', '/room/%E6%88%BF%201/game', '/join/k7Qm2xVdP4sT'])(
		'保留 %s',
		(path) => {
			expect(getReturnPath(path)).toBe(path);
		}
	);

	it.each([
		null,
		undefined,
		'',
		'https://example.com',
		'//example.com/room/1',
		'/\\example.com',
		'/room/1/lobby?next=https://example.com',
		'/room/../auth/google',
		'/room/1\\..\\x',
		'/room/1/lobby\n',
		'javascript:alert(1)',
		'/auth/login',
		'/join/',
		'/join/abc/../../auth',
		'/join/abc?next=https://example.com'
	])('%s 回到首頁', (path) => {
		expect(getReturnPath(path)).toBe('/');
	});
});

describe('getLoginPath', () => {
	it('帶上原本的房間網址', () => {
		expect(getLoginPath('/room/123456/lobby')).toBe(
			'/auth/login?redirectTo=%2Froom%2F123456%2Flobby'
		);
		expect(getLoginPath('/')).toBe('/auth/login');
	});
});
