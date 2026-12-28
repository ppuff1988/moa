import { render } from 'vitest-browser-svelte';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const connection = vi.hoisted(() => {
	const handlers = new Map<string, Set<(data?: unknown) => void>>();
	return {
		handlers,
		available: true,
		socket: {
			on: (event: string, handler: (data?: unknown) => void) => {
				if (!handlers.has(event)) handlers.set(event, new Set());
				handlers.get(event)!.add(handler);
			},
			off: (event: string, handler: (data?: unknown) => void) =>
				handlers.get(event)?.delete(handler)
		},
		emit: (event: string, data?: unknown) =>
			handlers.get(event)?.forEach((handler) => handler(data))
	};
});
vi.mock('$lib/utils/socket', () => ({
	getSocket: () => (connection.available ? connection.socket : null)
}));

import IdentifyPlayerPhase from './IdentifyPlayerPhase.svelte';

const props = {
	roomName: 'test',
	currentUser: { id: 10, nickname: '小安' },
	players: [
		{ id: 1, userId: 10, nickname: '小安', roleName: '許愿', isHost: true },
		{ id: 2, userId: 20, nickname: '小美', roleName: '老朝奉', isHost: false }
	]
};
const status = (votedCount: number, hasVoted = true) => ({
	votedCount,
	totalEligibleVoters: 2,
	hasVoted,
	allVoted: votedCount === 2
});
const reply = (data: unknown) => new Response(JSON.stringify(data));
const publish = { name: /公布鑑人結果/ };

beforeEach(() => {
	connection.handlers.clear();
	connection.available = true;
});
afterEach(() => vi.unstubAllGlobals());

it('房主錯過最後一票，重新加入房間後不需重新整理即可公布', async () => {
	let current = status(1);
	vi.stubGlobal(
		'fetch',
		vi.fn(async () => reply(current))
	);
	const screen = render(IdentifyPlayerPhase, props);
	await expect.element(screen.getByText('當前進度: 1 / 2')).toBeVisible();
	current = status(2);
	connection.emit('room-update');
	await expect.element(screen.getByRole('button', publish)).toBeVisible();
	screen.unmount();
	expect([...connection.handlers.values()].every((set) => set.size === 0)).toBe(true);
});

it('沒有 Socket 時仍讀取進度，回到前景會重新同步', async () => {
	connection.available = false;
	let current = status(1);
	vi.stubGlobal(
		'fetch',
		vi.fn(async () => reply(current))
	);
	const screen = render(IdentifyPlayerPhase, props);
	await expect.element(screen.getByText('當前進度: 1 / 2')).toBeVisible();
	current = status(2);
	document.dispatchEvent(new Event('visibilitychange'));
	await expect.element(screen.getByRole('button', publish)).toBeVisible();
});

it('本人投下最後一票後，即使沒收到事件也能公布', async () => {
	let current = status(1, false);
	vi.stubGlobal(
		'fetch',
		vi.fn(async (_url: string, options?: RequestInit) => {
			if (options?.method === 'POST') current = status(2);
			return reply(current);
		})
	);
	const screen = render(IdentifyPlayerPhase, props);
	await screen.getByRole('button', { name: /小美/ }).click();
	await screen.getByRole('button', { name: /提交/ }).click();
	await expect.element(screen.getByRole('button', publish)).toBeVisible();
});

it('較早的進度回應不會覆蓋較新的投票事件', async () => {
	let respondStale: (response: Response) => void = () => {};
	let reads = 0;
	vi.stubGlobal(
		'fetch',
		vi.fn(() =>
			++reads === 1
				? new Promise<Response>((resolve) => (respondStale = resolve))
				: Promise.resolve(reply(status(2)))
		)
	);
	const screen = render(IdentifyPlayerPhase, props);
	connection.emit('player-voted-identification', { votedCount: 2, totalEligibleVoters: 2 });
	await expect.element(screen.getByRole('button', publish)).toBeVisible();
	respondStale(reply(status(0, false)));
	await new Promise((resolve) => setTimeout(resolve, 50));
	await expect.element(screen.getByRole('button', publish)).toBeVisible();
	await expect.element(screen.getByText('當前進度: 2 / 2')).toBeVisible();
});
