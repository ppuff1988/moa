import { render } from 'vitest-browser-svelte';
import { afterEach, expect, it, vi } from 'vitest';
import SeatingSetup from './SeatingSetup.svelte';

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

it('saves physical seats in left-neighbour order and requires saving new adjustments', async () => {
	let seats: number[] | null = null;
	const onready = vi.fn();
	vi.stubGlobal(
		'fetch',
		vi.fn(async (_url: string, options?: RequestInit) => {
			if (options?.method === 'PATCH') seats = JSON.parse(options.body as string).seatOrder;
			return new Response(
				JSON.stringify({
					seatingMode: 'manual',
					seatOrder: seats,
					editable: true,
					players: [
						{ id: 1, userId: 10, nickname: '小安', isHost: true },
						{ id: 2, userId: 20, nickname: '小美', isHost: false },
						{ id: 3, userId: 30, nickname: '阿哲', isHost: false }
					]
				})
			);
		})
	);
	const screen = render(SeatingSetup, {
		roomName: 'test',
		currentUserId: 10,
		isHost: true,
		onready
	});
	await screen.getByRole('button', { name: '將阿哲往前移' }).click();
	expect(onready).toHaveBeenLastCalledWith(false);
	await screen.getByRole('button', { name: '確認現場座位' }).click();
	await expect.poll(() => seats).toEqual([1, 3, 2]);
	await expect.poll(() => onready.mock.lastCall).toEqual([true]);
	await expect.element(screen.getByText(/你的左邊：阿哲/)).toBeVisible();
	await expect.element(screen.getByText(/你的右邊：小美/)).toBeVisible();
	await screen.getByRole('button', { name: '將阿哲往後移' }).click();
	await expect.poll(() => onready.mock.lastCall).toEqual([false]);
});

it('shows neighbours to guests without exposing ordering controls', async () => {
	vi.stubGlobal(
		'fetch',
		vi.fn(
			async () =>
				new Response(
					JSON.stringify({
						seatingMode: 'manual',
						seatOrder: [1, 3, 2],
						editable: true,
						players: [
							{ id: 1, userId: 10, nickname: '小安', isHost: true },
							{ id: 2, userId: 20, nickname: '小美', isHost: false },
							{ id: 3, userId: 30, nickname: '阿哲', isHost: false }
						]
					})
				)
		)
	);
	const screen = render(SeatingSetup, { roomName: 'test', currentUserId: 20, isHost: false });
	await expect.element(screen.getByText(/你的左邊：小安/)).toBeVisible();
	await expect.element(screen.getByText(/你的右邊：阿哲/)).toBeVisible();
	await expect
		.element(screen.getByRole('button', { name: '確認現場座位' }))
		.not.toBeInTheDocument();
});

const manualSeats = {
	seatingMode: 'manual',
	seatOrder: null,
	editable: true,
	players: [
		{ id: 1, userId: 10, nickname: '小安', isHost: true },
		{ id: 2, userId: 20, nickname: '小美', isHost: false }
	]
};

// 假計時器不會推進 Response 的實際串流讀取，改用純物件回應。
const reply = (data: unknown) => ({ ok: true, json: async () => data }) as Response;

it('每次回應都超過輪詢間隔時，首筆資料仍會生效且請求不重疊', async () => {
	vi.useFakeTimers();
	let pending = 0;
	let maxPending = 0;
	const fetchMock = vi.fn(async () => {
		maxPending = Math.max(maxPending, ++pending);
		await new Promise((resolve) => setTimeout(resolve, 6000));
		pending--;
		return reply({ ...manualSeats, seatingMode: 'random', editable: false });
	});
	vi.stubGlobal('fetch', fetchMock);
	const onready = vi.fn();
	render(SeatingSetup, { roomName: 'test', currentUserId: 10, isHost: true, onready });
	await vi.advanceTimersByTimeAsync(6100);
	expect(onready).toHaveBeenLastCalledWith(true);
	await vi.advanceTimersByTimeAsync(30000);
	expect(fetchMock.mock.calls.length).toBeGreaterThan(2);
	expect(maxPending).toBe(1);
});

it('儲存完成後，較早送出的讀取失敗不會顯示舊錯誤', async () => {
	vi.useFakeTimers();
	let seatOrder: number[] | null = null;
	let reads = 0;
	let failStaleRead: (error: Error) => void = () => {};
	vi.stubGlobal(
		'fetch',
		vi.fn((_url: string, options?: RequestInit) => {
			if (options?.method === 'PATCH') {
				seatOrder = JSON.parse(options.body as string).seatOrder;
			} else if (++reads === 2) {
				return new Promise((_resolve, reject) => (failStaleRead = reject));
			}
			return Promise.resolve(reply({ ...manualSeats, seatOrder }));
		})
	);
	const { container } = render(SeatingSetup, {
		roomName: 'test',
		currentUserId: 10,
		isHost: true
	});
	await vi.advanceTimersByTimeAsync(5100);
	expect(reads).toBe(2);
	container.querySelector<HTMLButtonElement>('button.save')!.click();
	await vi.advanceTimersByTimeAsync(100);
	const status = () => container.querySelector('[role="status"]')?.textContent;
	const saved = status();
	expect(saved).toBeTruthy();
	failStaleRead(new Error('舊錯誤'));
	await vi.advanceTimersByTimeAsync(100);
	expect(status()).toBe(saved);
});
