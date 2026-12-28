import { render } from 'vitest-browser-svelte';
import { afterEach, expect, it, vi } from 'vitest';

const connection = vi.hoisted(() => {
	let progress: (() => void) | null = null;
	return {
		socket: {
			on: (_event: string, handler: () => void) => (progress = handler),
			off: () => (progress = null)
		},
		emitProgress: () => progress?.()
	};
});
vi.mock('$lib/utils/socket', () => ({ getSocket: () => connection.socket }));

import VotingPanel from './VotingPanel.svelte';

const state = {
	round: 1,
	chipBalance: 2,
	totalPlayers: 6,
	playerColor: '紅',
	playerColorCode: '#EF4444',
	hasSubmitted: false,
	ownVotes: {},
	submittedPlayers: []
};
const props = {
	roomName: 'test',
	onlineVotingEnabled: true,
	currentRound: 1,
	beastHeads: [
		{ id: 1, animal: '鼠', votes: 0 },
		{ id: 2, animal: '牛', votes: 0 }
	]
};
const reply = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });
const keepAll = { name: '確認保留全部籌碼' };

afterEach(() => vi.unstubAllGlobals());

it.each([
	['後續讀取成功', true],
	['後續讀取失敗', false]
])('提交前的讀取較晚回來時保持鎖定（%s）', async (_label, refetchOk) => {
	let respondStale: (response: Response) => void = () => {};
	let reads = 0;
	vi.stubGlobal(
		'fetch',
		vi.fn((_url: string, options?: RequestInit) => {
			if (options?.method === 'POST') {
				return Promise.resolve(
					reply({ completed: false, chipBalance: 2, hasSubmitted: true, votingResult: null })
				);
			}
			reads++;
			if (reads === 1) return Promise.resolve(reply(state));
			if (reads === 2) return new Promise<Response>((resolve) => (respondStale = resolve));
			return Promise.resolve(
				refetchOk ? reply({ ...state, hasSubmitted: true }) : reply({ message: '失敗' }, 500)
			);
		})
	);
	const screen = render(VotingPanel, props);
	await expect.element(screen.getByRole('button', keepAll)).toBeEnabled();
	connection.emitProgress();
	await expect.poll(() => reads).toBe(2);
	await screen.getByRole('button', keepAll).click();
	await screen.getByRole('button', { name: '確認並鎖定' }).click();
	await expect.element(screen.getByText('你的投票已鎖定')).toBeVisible();
	await expect.poll(() => reads).toBe(3);

	respondStale(reply(state));
	await new Promise((resolve) => setTimeout(resolve, 50));
	await expect.element(screen.getByText('你的投票已鎖定')).toBeVisible();
	await expect.element(screen.getByRole('button', keepAll)).not.toBeInTheDocument();
});
