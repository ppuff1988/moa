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
const publish = { name: /公布結果/ };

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
	await expect.element(screen.getByText('1／2 人已投票')).toBeVisible();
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
	await expect.element(screen.getByText('1／2 人已投票')).toBeVisible();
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
	await screen.getByRole('button', { name: '送出選擇' }).click();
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
	await expect.element(screen.getByText('2／2 人已投票')).toBeVisible();
});

it.each([
	['許愿', '誰是老朝奉？', 'laoChaoFeng'],
	['老朝奉', '誰是許愿？', 'xuYuan'],
	['藥不然', '誰是方震？', 'fangZhen']
])('%s只回答自己的問題', async (roleName, question, field) => {
	const fetchMock = vi.fn(async (_url: string, options?: RequestInit) =>
		reply(status(options ? 1 : 0, Boolean(options?.body)))
	);
	vi.stubGlobal('fetch', fetchMock);
	const players = [{ ...props.players[0], roleName }, props.players[1]];
	const screen = render(IdentifyPlayerPhase, { ...props, players });
	await expect.element(screen.getByRole('heading', { name: question })).toBeVisible();
	const submit = screen.getByRole('button', { name: '送出選擇' });
	await expect.element(submit).toBeDisabled();
	await expect.element(screen.getByRole('button', { name: /小安/ })).not.toBeInTheDocument();
	await screen.getByRole('button', { name: /小美/ }).click();
	await submit.click();
	await vi.waitFor(() => {
		const post = fetchMock.mock.calls.find(([, options]) => options?.method === 'POST');
		expect(JSON.parse(String(post?.[1]?.body))).toEqual({ votes: { [field]: 2 } });
	});
});

it('鄭國渠不投票；全員投完後只有房主能公布', async () => {
	let current = status(1, false);
	vi.stubGlobal(
		'fetch',
		vi.fn(async () => reply(current))
	);
	const players = [{ ...props.players[0], roleName: '鄭國渠', isHost: false }, props.players[1]];
	const screen = render(IdentifyPlayerPhase, { ...props, players });
	await expect.element(screen.getByText('你的角色不用投票，等其他玩家選完')).toBeVisible();
	current = status(2, false);
	connection.emit('player-voted-identification', { votedCount: 2, totalEligibleVoters: 2 });
	await expect.element(screen.getByText('全員已投票，等房主公布結果')).toBeVisible();
	await expect.element(screen.getByRole('button')).not.toBeInTheDocument();
});

it('等待時回顧三輪入選，第一名的真偽不公開', async () => {
	const votingResult = {
		secondPlace: { id: 2, isGenuine: true },
		artifacts: [
			{ id: 1, animal: '龍', votes: 5, rank: 1, colorBreakdown: [] },
			{ id: 2, animal: '蛇', votes: 4, rank: 2, colorBreakdown: [] },
			{ id: 3, animal: '馬', votes: 1, rank: null, colorBreakdown: [] }
		]
	};
	vi.stubGlobal(
		'fetch',
		vi.fn(async (url: string) =>
			reply(
				url.endsWith('/action-history')
					? { success: true, rounds: [{ roundNumber: 1, votingResult }] }
					: status(1)
			)
		)
	);
	const screen = render(IdentifyPlayerPhase, props);
	const recap = screen.getByRole('region', { name: '三輪入選' });
	await expect.element(recap).toBeVisible();
	expect(recap.element().textContent?.replace(/\s+/g, ' ')).toMatch(/第 1 輪 龍 未公開 蛇 真品/);
	expect(recap.element().textContent).not.toContain('馬');
});
