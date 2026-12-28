import { get, readable } from 'svelte/store';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { zhTW } from '$lib/i18n/messages/zh-TW';

const { goto, addNotification, handlers, socket } = vi.hoisted(() => {
	const handlers = new Map<string, (data?: unknown) => void>();
	return {
		goto: vi.fn(async () => {}),
		addNotification: vi.fn(),
		handlers,
		socket: {
			connected: true,
			emit: vi.fn(),
			on: vi.fn((event: string, handler: (data?: unknown) => void) => handlers.set(event, handler)),
			once: vi.fn(),
			off: vi.fn((event: string) => handlers.delete(event))
		}
	};
});
vi.mock('$app/navigation', () => ({ goto }));
vi.mock('$lib/i18n', () => ({ useI18n: () => readable(zhTW) }));
vi.mock('$lib/stores/notifications', () => ({ addNotification }));
vi.mock('$lib/utils/socket', () => ({ getSocket: () => socket, initSocket: () => socket }));

import { useRoomLobby } from '../useRoomLobby';

const room = {
	game: {
		id: 'game-1',
		roomName: '123456',
		status: 'waiting',
		hostId: 1,
		playerCount: 1,
		autoAssignRolesAndColors: true,
		onlineVotingEnabled: true
	},
	players: []
};
const reply = (data: unknown, status = 200) =>
	({ ok: status < 400, status, json: async () => data }) as Response;

describe('useRoomLobby', () => {
	let roomReply: () => Promise<Response>;
	let profileReply: () => Promise<Response>;
	let roomRequests: number;

	beforeEach(() => {
		vi.useFakeTimers();
		vi.clearAllMocks();
		handlers.clear();
		roomRequests = 0;
		roomReply = async () => reply(room);
		profileReply = async () => reply({ id: 1, nickname: '小安' });
		vi.stubGlobal(
			'fetch',
			vi.fn((url: string) => {
				if (url === '/api/user/profile') return profileReply();
				roomRequests++;
				return roomReply();
			})
		);
	});
	afterEach(() => {
		vi.useRealTimers();
		vi.unstubAllGlobals();
	});

	it('延遲讀取前離開大廳，不再讀取舊房間', async () => {
		const lobby = useRoomLobby('123456');
		await lobby.initialize();
		await vi.advanceTimersByTimeAsync(300);
		lobby.cleanup();
		await vi.advanceTimersByTimeAsync(30_000);
		expect(roomRequests).toBe(0);
	});

	it.each([
		['成功', 200],
		['失敗', 403]
	])('房間請求途中離開，%s回應不啟動輪詢也不導頁', async (_label, status) => {
		let respond: (response: Response) => void = () => {};
		roomReply = () => new Promise((resolve) => (respond = resolve));
		const lobby = useRoomLobby('123456');
		await lobby.initialize();
		await vi.advanceTimersByTimeAsync(500);
		expect(roomRequests).toBe(1);
		lobby.cleanup();
		respond(reply(room, status));
		await vi.advanceTimersByTimeAsync(30_000);
		expect(roomRequests).toBe(1);
		expect(get(lobby.autoAssignRolesAndColors)).toBe(false);
		expect(goto).not.toHaveBeenCalled();
		expect(addNotification).not.toHaveBeenCalled();
	});

	it('讀取使用者途中離開，不註冊監聽器', async () => {
		let respond: (response: Response) => void = () => {};
		profileReply = () => new Promise((resolve) => (respond = resolve));
		const lobby = useRoomLobby('123456');
		const initializing = lobby.initialize();
		lobby.cleanup();
		respond(reply({ id: 1, nickname: '小安' }));
		await initializing;
		await vi.advanceTimersByTimeAsync(30_000);
		expect(handlers.size).toBe(0);
		expect(roomRequests).toBe(0);
	});

	it('留在大廳時持續輪詢；缺少設定的部分更新保留模式', async () => {
		const lobby = useRoomLobby('123456');
		await lobby.initialize();
		await vi.advanceTimersByTimeAsync(5_600);
		expect(roomRequests).toBe(2);
		handlers.get('room-update')!({ game: { status: 'waiting', hostId: 1 }, players: [] });
		expect(get(lobby.autoAssignRolesAndColors)).toBe(true);
		expect(get(lobby.onlineVotingEnabled)).toBe(true);
		lobby.cleanup();
	});
});
