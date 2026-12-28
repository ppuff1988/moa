import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
	kickRoomPlayer: vi.fn(),
	getGameState: vi.fn(),
	removeSockets: vi.fn(),
	emit: vi.fn()
}));

vi.mock('$lib/server/api-helpers', () => ({
	verifyHostWithStatus: vi.fn(async () => ({
		user: { id: 1 },
		game: { id: 'game-1', roomName: '123456' }
	}))
}));
vi.mock('$lib/server/game', () => ({ getGameState: mocks.getGameState }));
vi.mock('$lib/server/game-room-kick', () => ({ kickRoomPlayer: mocks.kickRoomPlayer }));
vi.mock('$lib/server/socket', () => ({
	enqueuePresenceTransition: (_room: string, _user: number, action: () => unknown) => action(),
	getSocketIO: () => ({ to: () => ({ emit: mocks.emit }) }),
	removePlayerSocketsFromRoom: mocks.removeSockets
}));

import { POST } from './+server';

const kick = (body: unknown = { targetUserId: 2 }) =>
	POST({
		request: new Request('http://localhost', { method: 'POST', body: JSON.stringify(body) }),
		params: { name: '123456' }
	} as Parameters<typeof POST>[0]);

describe('踢人通知', () => {
	beforeEach(() => {
		vi.resetAllMocks();
		vi.spyOn(console, 'error').mockImplementation(() => {});
	});

	it('終止已提交後，清理連線失敗仍回報成功', async () => {
		mocks.kickRoomPlayer.mockResolvedValue({ ok: true, nickname: '小安', terminated: true });
		mocks.removeSockets.mockRejectedValue(new Error('adapter down'));
		const response = await kick();
		expect(response.status).toBe(200);
		expect(await response.json()).toMatchObject({ gameEnded: true });
	});

	it('讀取房間狀態失敗不影響已完成的踢人', async () => {
		mocks.kickRoomPlayer.mockResolvedValue({ ok: true, nickname: '小安', terminated: false });
		mocks.getGameState.mockRejectedValue(new Error('db down'));
		expect((await kick()).status).toBe(200);
	});

	it('交易拒絕時不發送任何事件', async () => {
		mocks.kickRoomPlayer.mockResolvedValue({ ok: false, status: 404, message: 'x' });
		expect((await kick()).status).toBe(404);
		expect(mocks.emit).not.toHaveBeenCalled();
	});

	it('JSON null 視為缺少目標玩家', async () => {
		expect((await kick(null)).status).toBe(400);
	});
});
