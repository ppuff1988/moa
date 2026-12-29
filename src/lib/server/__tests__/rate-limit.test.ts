import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
	RateLimiter,
	consumeRateLimit,
	getClientIp,
	releaseRateLimit
} from '$lib/server/rate-limit';

describe('RateLimiter', () => {
	beforeEach(() => vi.useFakeTimers());
	afterEach(() => vi.useRealTimers());

	it('達到上限後拒絕，時間窗過後恢復', () => {
		const limiter = new RateLimiter(2, 1000);
		expect([limiter.consume('a'), limiter.consume('a'), limiter.consume('a')]).toEqual([
			true,
			true,
			false
		]);
		expect(limiter.consume('b')).toBe(true);
		vi.advanceTimersByTime(1000);
		expect(limiter.consume('a')).toBe(true);
	});

	it('退回的次數不列入計算', () => {
		const limiter = new RateLimiter(1, 1000);
		for (let i = 0; i < 5; i++) {
			expect(limiter.consume('a')).toBe(true);
			limiter.release('a');
		}
	});

	it('大量不同的 key 不會讓記錄無限增加', () => {
		const limiter = new RateLimiter(1, 1000);
		for (let i = 0; i < 10_050; i++) limiter.consume(String(i));
		expect((limiter as unknown as { entries: Map<string, unknown> }).entries.size).toBe(10_000);
		expect(limiter.consume('10049')).toBe(false);
	});
});

describe('consumeRateLimit', () => {
	afterEach(() => vi.unstubAllEnvs());

	it('正式環境才限制，且被拒絕時不計入其他項目', () => {
		for (let i = 0; i < 50; i++) expect(consumeRateLimit(['joinUser', 'test-env'])).toBe(true);

		vi.stubEnv('NODE_ENV', 'production');
		for (let i = 0; i < 10; i++) {
			expect(consumeRateLimit(['loginIp', 'ip'], ['loginAccount', 'ip|a'])).toBe(true);
		}
		for (let i = 0; i < 100; i++) {
			expect(consumeRateLimit(['loginIp', 'ip'], ['loginAccount', 'ip|a'])).toBe(false);
		}
		expect(consumeRateLimit(['loginIp', 'ip'], ['loginAccount', 'ip|b'])).toBe(true);

		releaseRateLimit(['loginAccount', 'ip|a']);
		expect(consumeRateLimit(['loginAccount', 'ip|a'])).toBe(true);
	});
});

describe('getClientIp', () => {
	const ipOf = (header?: string) =>
		getClientIp({
			request: new Request('http://localhost', {
				headers: header ? { 'cf-connecting-ip': header } : {}
			}),
			getClientAddress: () => '127.0.0.1'
		});

	it.each([
		[undefined, '127.0.0.1'],
		['203.0.113.7', '203.0.113.7'],
		['::ffff:203.0.113.7', '::ffff:203.0.113.7'],
		['2001:db8:1:2:aaaa:bbbb:cccc:dddd', '2001:db8:1:2'],
		['2001:0DB8:1:2::1', '2001:db8:1:2'],
		['2001:db8::1', '2001:db8:0:0'],
		['::1', '0:0:0:0']
	])('%s → %s', (header, expected) => expect(ipOf(header)).toBe(expected));
});
