const PATH_PREFIX = new Map([
	['discord.gg', ''],
	['www.discord.gg', ''],
	['discord.com', 'invite'],
	['www.discord.com', 'invite'],
	['discordapp.com', 'invite'],
	['www.discordapp.com', 'invite']
]);

/**
 * 正確時回傳統一格式 https://discord.gg/代碼，否則回傳 null。代碼有分大小寫。
 * 只檢查格式，不保證邀請仍然有效。前後端共用，以伺服器結果為準。
 */
export function parseDiscordInvite(input: unknown): string | null {
	if (typeof input !== 'string') return null;
	const text = input.trim();
	if (!text || text.length > 200) return null;

	let url: URL;
	try {
		url = new URL(/^[a-z][a-z\d+.-]*:/i.test(text) ? text : `https://${text}`);
	} catch {
		return null;
	}
	if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
	if (url.username || url.password || url.port) return null;

	const prefix = PATH_PREFIX.get(url.hostname);
	if (prefix === undefined) return null;
	const parts = url.pathname.split('/').filter(Boolean);
	if (prefix && parts.shift() !== prefix) return null;
	if (parts.length !== 1 || !/^[A-Za-z0-9-]{2,64}$/.test(parts[0])) return null;
	return `https://discord.gg/${parts[0]}`;
}
