import { parseDiscordInvite } from '$lib/utils/discord-invite';
import type { SeatingMode } from '$lib/types/discussion';
import { RoomError } from './room-error';

export interface RoomSettings {
	isPublic: boolean;
	/** 公開房沒有密碼 */
	roomPassword: string | null;
	/** undefined 表示請求沒有提到連結，不更動使用者記住的連結 */
	discordInviteUrl: string | null | undefined;
	autoAssignRolesAndColors: boolean;
	onlineVotingEnabled: boolean;
	seatingMode: SeatingMode;
}

export const INVALID_INVITE_MESSAGE = '請貼 Discord 邀請連結，例如 https://discord.gg/xxxx';

/** 空白代表清除；有內容但格式不對時拒絕。 */
export function parseInviteInput(input: unknown): string | null {
	if (input === null || (typeof input === 'string' && !input.trim())) return null;
	const invite = parseDiscordInvite(input);
	if (!invite) throw new RoomError(INVALID_INVITE_MESSAGE);
	return invite;
}

function parseBoolean(input: unknown, message: string): boolean {
	if (input === undefined) return false;
	if (typeof input !== 'boolean') throw new RoomError(message);
	return input;
}

function parsePassword(input: unknown): string {
	if (!input) throw new RoomError('請填寫房間密碼');
	if (typeof input !== 'string' || input.trim().length < 3) {
		throw new RoomError('密碼長度最少需要 3 個字元');
	}
	return input;
}

/** 驗證建房請求。公開房固定自動分派角色、線上投票與隨機座位，不採用請求中的值。 */
export function parseRoomSettings(input: unknown): RoomSettings {
	const body = (input ?? {}) as Record<string, unknown>;
	const { seatingMode = 'random' } = body;
	if (seatingMode !== 'random' && seatingMode !== 'manual') {
		throw new RoomError('座位模式必須為隨機或依現場座位');
	}
	const isPublic = parseBoolean(body.isPublic, '公開房設定必須是布林值');
	const roomPassword = isPublic ? null : parsePassword(body.password);
	const autoAssignRolesAndColors = parseBoolean(
		body.autoAssignRolesAndColors,
		'自動分派設定必須是布林值'
	);
	const onlineVotingEnabled = parseBoolean(body.onlineVotingEnabled, '線上投票設定必須是布林值');
	const discordInviteUrl =
		body.discordInviteUrl === undefined ? undefined : parseInviteInput(body.discordInviteUrl);

	if (isPublic) {
		if (!discordInviteUrl) throw new RoomError(INVALID_INVITE_MESSAGE);
		return {
			isPublic,
			roomPassword,
			discordInviteUrl,
			autoAssignRolesAndColors: true,
			onlineVotingEnabled: true,
			seatingMode: 'random'
		};
	}
	return {
		isPublic,
		roomPassword,
		discordInviteUrl,
		autoAssignRolesAndColors,
		onlineVotingEnabled,
		seatingMode
	};
}
