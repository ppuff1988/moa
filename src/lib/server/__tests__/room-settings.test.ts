import { describe, expect, it } from 'vitest';
import { INVALID_INVITE_MESSAGE, parseRoomSettings } from '../room-settings';

const invite = 'https://discord.gg/AbC';

describe('parseRoomSettings', () => {
	it('公開房強制自動分派、線上投票與隨機座位，並忽略密碼', () => {
		expect(
			parseRoomSettings({
				isPublic: true,
				password: 'secret',
				discordInviteUrl: 'discord.com/invite/AbC',
				autoAssignRolesAndColors: false,
				onlineVotingEnabled: false,
				seatingMode: 'manual'
			})
		).toEqual({
			isPublic: true,
			roomPassword: null,
			discordInviteUrl: invite,
			autoAssignRolesAndColors: true,
			onlineVotingEnabled: true,
			seatingMode: 'random'
		});
	});

	it.each([undefined, null, '', '  '])('公開房必須有邀請連結：%j', (discordInviteUrl) => {
		expect(() => parseRoomSettings({ isPublic: true, discordInviteUrl })).toThrow(
			INVALID_INVITE_MESSAGE
		);
	});

	it('私人房保留原本設定，連結可以不填、清除或不提', () => {
		const settings = {
			password: 'secret',
			autoAssignRolesAndColors: false,
			onlineVotingEnabled: true,
			seatingMode: 'manual'
		};
		expect(parseRoomSettings(settings)).toMatchObject({
			isPublic: false,
			roomPassword: 'secret',
			autoAssignRolesAndColors: false,
			onlineVotingEnabled: true,
			seatingMode: 'manual',
			discordInviteUrl: undefined
		});
		expect(parseRoomSettings({ ...settings, discordInviteUrl: '' }).discordInviteUrl).toBeNull();
		expect(parseRoomSettings({ ...settings, discordInviteUrl: invite }).discordInviteUrl).toBe(
			invite
		);
	});

	it.each([
		[{ password: 'secret', discordInviteUrl: 'https://example.com/x' }, INVALID_INVITE_MESSAGE],
		[{ password: 'secret', discordInviteUrl: 5 }, INVALID_INVITE_MESSAGE],
		[{ isPublic: 'true', discordInviteUrl: invite }, '公開房設定必須是布林值'],
		[{ password: 'ab' }, '密碼長度最少需要 3 個字元'],
		[null, '請填寫房間密碼']
	])('拒絕不正確的設定：%j', (body, message) => {
		expect(() => parseRoomSettings(body)).toThrow(message);
	});
});
