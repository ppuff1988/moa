import { json } from '@sveltejs/kit';

const MINUTE = 60_000;
const MAX_KEYS = 10_000;

/** 固定時間窗的次數限制。網站只有一個程序，記在記憶體即可；重新啟動後歸零。 */
export class RateLimiter {
	private readonly entries = new Map<string, { count: number; resetAt: number }>();

	constructor(
		private readonly limit: number,
		private readonly windowMs: number
	) {}

	/** 先計次再執行，避免同時送出大量請求時全部通過檢查。超過上限時回傳 false。 */
	consume(key: string): boolean {
		const now = Date.now();
		const entry = this.entries.get(key);
		if (entry && entry.resetAt > now) {
			if (entry.count >= this.limit) return false;
			entry.count++;
			return true;
		}

		this.entries.delete(key);
		if (this.entries.size >= MAX_KEYS) this.prune(now);
		this.entries.set(key, { count: 1, resetAt: now + this.windowMs });
		return true;
	}

	/** 退回一次，用於只計算失敗次數的情況。 */
	release(key: string): void {
		const entry = this.entries.get(key);
		if (entry && entry.count > 0) entry.count--;
	}

	/** 清除過期的紀錄；仍然太多時移除最舊的，避免記憶體無限增加。 */
	private prune(now: number): void {
		for (const [key, entry] of this.entries) {
			if (entry.resetAt <= now) this.entries.delete(key);
		}
		for (const key of this.entries.keys()) {
			if (this.entries.size < MAX_KEYS) break;
			this.entries.delete(key);
		}
	}
}

// 玩家常在同一地點共用一個 IP，因此 IP 的上限遠高於單一帳號。
const limiters = {
	/** 同一來源對同一帳號的登入失敗 */
	loginAccount: new RateLimiter(10, 15 * MINUTE),
	/** 同一來源的登入失敗 */
	loginIp: new RateLimiter(60, 15 * MINUTE),
	registerIp: new RateLimiter(30, 60 * MINUTE),
	/** 寄到同一信箱的郵件 */
	mailAddress: new RateLimiter(5, 60 * MINUTE),
	/** 同一來源要求寄出的郵件 */
	mailIp: new RateLimiter(30, 60 * MINUTE),
	/** 同一玩家輸入錯誤的房間名稱或密碼 */
	joinUser: new RateLimiter(20, 10 * MINUTE),
	/** 同一玩家建立公開房 */
	createPublicRoom: new RateLimiter(10, 60 * MINUTE)
};

type RateLimitCheck = [name: keyof typeof limiters, key: string | number];

/** 只在正式環境限制：自動化測試會從同一個 IP 大量註冊與登入。 */
const isEnabled = () => process.env.NODE_ENV === 'production';

/** 任一項超過上限就回傳 false，且不計入其他項。 */
export function consumeRateLimit(...checks: RateLimitCheck[]): boolean {
	if (!isEnabled()) return true;
	for (const [index, [name, key]] of checks.entries()) {
		if (!limiters[name].consume(String(key))) {
			releaseRateLimit(...checks.slice(0, index));
			return false;
		}
	}
	return true;
}

export function releaseRateLimit(...checks: RateLimitCheck[]): void {
	if (!isEnabled()) return;
	for (const [name, key] of checks) limiters[name].release(String(key));
}

export const RATE_LIMIT_MESSAGE = '嘗試次數過多，請稍後再試';

export function rateLimitedResponse(): Response {
	return json({ message: RATE_LIMIT_MESSAGE }, { status: 429 });
}

/**
 * 玩家的 IP。網站只接受本機的 Cloudflare Tunnel 連入，cf-connecting-ip 由 Cloudflare 設定，外部無法偽造。
 * IPv6 使用者通常擁有整個 /64，因此以前四段計算。
 */
export function getClientIp(event: { request: Request; getClientAddress: () => string }): string {
	const ip = event.request.headers.get('cf-connecting-ip') ?? event.getClientAddress();
	if (!ip.includes(':') || ip.includes('.')) return ip;
	const [head, tail] = ip.toLowerCase().split('::');
	const groups = head ? head.split(':') : [];
	if (tail !== undefined) {
		const rest = tail ? tail.split(':') : [];
		while (groups.length + rest.length < 8) groups.push('0');
		groups.push(...rest);
	}
	return groups
		.slice(0, 4)
		.map((group) => group.replace(/^0+(?=.)/, ''))
		.join(':');
}
