import { describe, expect, it, vi } from 'vitest';
import { fetchRoomUpdate, toRoomUpdate } from '../../../../scripts/room-update.js';

const game = {
	id: 'game-1',
	roomName: '123456',
	hostId: 1,
	status: 'waiting',
	autoAssignRolesAndColors: true,
	onlineVotingEnabled: false,
	playerCount: 1,
	isPublic: false
};
const player = {
	id: 10,
	userId: 1,
	nickname: '小安',
	avatar: null,
	color: '紅',
	colorCode: '#EF4444',
	isHost: true,
	isReady: true,
	isOnline: true,
	roomPresence: 'active' as const,
	leftAt: null,
	joinedAt: null
};
const secrets = {
	roomPassword: 'secret',
	totalScore: 0,
	discordInviteUrl: 'https://discord.gg/abc',
	blockedUserIds: [7]
};
const playerSecrets = { roleId: 5, canAction: false };

describe('公開房間事件', () => {
	it('只輸出白名單欄位，不含角色、行動資格與房間密碼', () => {
		expect(toRoomUpdate({ ...game, ...secrets }, [{ ...player, ...playerSecrets }])).toEqual({
			game,
			players: [player]
		});
	});

	it('正式環境讀取的資料套用同一份格式，查詢不讀取角色', async () => {
		const query = vi.fn(async (text: string) => ({
			rows: text.includes('game_players')
				? [{ ...player, ...playerSecrets }]
				: [{ ...game, ...secrets }]
		}));
		expect(await fetchRoomUpdate({ query }, game.id)).toEqual({ game, players: [player] });
		for (const [text] of query.mock.calls) {
			expect(text).not.toMatch(/role_id|can_action|room_password|discord|blocked|offline_since|\*/);
		}
	});
});
