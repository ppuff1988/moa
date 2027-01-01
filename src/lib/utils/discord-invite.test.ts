import { describe, expect, it } from 'vitest';
import { parseDiscordInvite } from './discord-invite';

describe('parseDiscordInvite', () => {
	it.each([
		['https://discord.gg/AbC-12', 'https://discord.gg/AbC-12'],
		['discord.gg/AbC12', 'https://discord.gg/AbC12'],
		['  http://www.discord.gg/AbC12/ ', 'https://discord.gg/AbC12'],
		['https://discord.com/invite/AbC12?event=1', 'https://discord.gg/AbC12'],
		['https://DISCORDAPP.com/invite/AbC12', 'https://discord.gg/AbC12']
	])('接受並統一格式：%s', (input, expected) => {
		expect(parseDiscordInvite(input)).toBe(expected);
	});

	it.each([
		'',
		'abc',
		'https://discord.gg/',
		'https://discord.gg/a/b',
		'https://discord.com/channels/123/456',
		'https://discord.gg.example.com/abc',
		'https://example.com/discord.gg/abc',
		'https://discord.gg@example.com/abc',
		'https://discord.gg:8443/abc',
		'javascript:alert(1)//discord.gg/abc',
		`https://discord.gg/${'a'.repeat(200)}`,
		null,
		undefined,
		123,
		{ toString: () => 'https://discord.gg/abc' }
	])('拒絕：%s', (input) => {
		expect(parseDiscordInvite(input)).toBeNull();
	});
});
