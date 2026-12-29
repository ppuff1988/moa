import { render } from 'vitest-browser-svelte';
import { afterEach, expect, it, vi } from 'vitest';
import DiscussionPanel from './DiscussionPanel.svelte';
import type { DiscussionData, DiscussionNote, NotePatch } from '$lib/types/discussion';
import { applyNoteChange, emptyNote } from '$lib/utils/discussion';
import { page } from '@vitest/browser/context';

const data: DiscussionData = {
	gameId: 'example',
	ownerPlayerId: 1,
	ownerCamp: 'good',
	round: 1,
	availableRounds: [1],
	editable: true,
	notesAvailable: true,
	seatOrder: [1, 2],
	players: [
		{
			playerId: 1,
			nickname: '小安',
			color: '紅',
			colorCode: '#ef4444',
			seatPosition: 1,
			actionPosition: 2,
			speakingPosition: 1
		},
		{
			playerId: 2,
			nickname: '小美',
			color: '藍',
			colorCode: '#3b82f6',
			seatPosition: 2,
			actionPosition: 1,
			speakingPosition: 2
		}
	],
	artifacts: [
		{ id: 10, animal: '鼠' },
		{ id: 11, animal: '牛' },
		{ id: 12, animal: '虎' },
		{ id: 13, animal: '兔' }
	],
	myClaims: { 10: 'genuine', 11: 'fake', 12: 'unable' }
};
afterEach(() => {
	vi.unstubAllGlobals();
	sessionStorage.clear();
});

it('edits a private alignment inline and keeps it through sorting, views and clearing', async () => {
	let note = emptyNote(2);
	vi.stubGlobal(
		'fetch',
		vi.fn(async (url: string, options?: RequestInit) => {
			if (options?.method === 'PATCH') {
				const patch = JSON.parse(options.body as string) as NotePatch;
				note = { ...applyNoteChange(note, patch.change), version: note.version + 1 };
				return new Response(JSON.stringify({ conflict: false, note }));
			}
			return new Response(
				JSON.stringify(url.includes('discussion-notes') ? { notes: [note] } : data)
			);
		})
	);
	const screen = render(DiscussionPanel, {
		roomName: 'test',
		userId: 100,
		currentRound: 1,
		phase: 'discussion'
	});
	const heading = screen.getByRole('button', { name: /發言 2.*小美/ });
	await expect.element(heading).toBeVisible();
	// 不必展開就能判斷，兩種排序的操作相同
	const judgment = screen.getByRole('group', { name: '小美的陣營判斷' });
	const expectChosen = (name: string) =>
		expect
			.element(judgment.getByRole('button', { name, exact: true }))
			.toHaveAttribute('aria-pressed', 'true');
	await expectChosen('未判斷');
	await judgment.getByRole('button', { name: '偏壞人', exact: true }).click();
	await expectChosen('偏壞人');
	await expect.poll(() => note.version).toBe(1);
	await screen.getByRole('button', { name: '依行動', exact: true }).click();
	await expectChosen('偏壞人');
	await screen.getByRole('button', { name: '按獸首對照', exact: true }).click();
	await screen.getByRole('button', { name: '按玩家記錄', exact: true }).click();
	await screen.getByRole('button', { name: '依發言', exact: true }).click();
	await expectChosen('偏壞人');
	await judgment.getByRole('button', { name: '未判斷', exact: true }).click();
	await expectChosen('未判斷');
	await expect.poll(() => note.version).toBe(2);
});

it('shows saved alignment but disables editing when a game has ended', async () => {
	vi.stubGlobal(
		'fetch',
		vi.fn(
			async (url: string) =>
				new Response(
					JSON.stringify(
						url.includes('discussion-notes')
							? { notes: [{ ...emptyNote(2), alignment: 'good' }] }
							: { ...data, editable: false }
					)
				)
		)
	);
	const screen = render(DiscussionPanel, {
		roomName: 'test',
		userId: 100,
		currentRound: 1,
		phase: 'finished'
	});
	await screen.getByRole('button', { name: '私人筆記', exact: true }).click();
	const heading = screen.getByRole('button', { name: /發言 2.*小美/ });
	await expect.element(heading).toBeVisible();
	const judgment = screen.getByRole('group', { name: '小美的陣營判斷' });
	await expect
		.element(judgment.getByRole('button', { name: '偏好人', exact: true }))
		.toHaveAttribute('aria-pressed', 'true');
	for (const label of ['偏好人', '未判斷', '偏壞人']) {
		await expect.element(judgment.getByRole('button', { name: label, exact: true })).toBeDisabled();
	}
});

it.each([6, 7, 8])(
	'fits alignment controls with %i players and long names on phones',
	async (count) => {
		const players = Array.from({ length: count }, (_, index) => ({
			...data.players[0],
			playerId: index + 1,
			nickname:
				index === 0
					? '這是一個很長很長的玩家名稱用來確認手機不會水平溢出'
					: `PlayerWithALongUnbrokenName${index}`,
			speakingPosition: index + 1,
			actionPosition: count - index
		}));
		vi.stubGlobal(
			'fetch',
			vi.fn(
				async (url: string) =>
					new Response(
						JSON.stringify(
							url.includes('discussion-notes')
								? { notes: [] }
								: { ...data, players, seatOrder: players.map((p) => p.playerId) }
						)
					)
			)
		);
		const screen = render(DiscussionPanel, {
			roomName: 'test',
			userId: 100,
			currentRound: 1,
			phase: 'discussion'
		});
		await screen
			.getByRole('button', { name: new RegExp(`發言 1.*${players[0].nickname}`) })
			.click();
		const group = screen.getByRole('group', { name: `${players[0].nickname}的陣營判斷` });
		for (const width of [375, 390, 430, 1024, 1440]) {
			await page.viewport(width, 844);
			expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width);
			const boxes = group
				.getByRole('button')
				.elements()
				.map((button) => button.getBoundingClientRect());
			expect(boxes).toHaveLength(3);
			for (const box of boxes) {
				expect(box.width).toBeGreaterThanOrEqual(44);
				expect(box.height).toBeGreaterThanOrEqual(44);
				expect(box.right).toBeLessThanOrEqual(width);
			}
		}
	}
);

it('defaults to speaking order when action progresses into discussion', async () => {
	let inDiscussion = false;
	vi.stubGlobal(
		'fetch',
		vi.fn(
			async (url: string) =>
				new Response(
					JSON.stringify(
						url.includes('discussion-notes')
							? { notes: [] }
							: inDiscussion
								? data
								: {
										...data,
										notesAvailable: false,
										availableRounds: [],
										players: data.players.map((player) => ({ ...player, speakingPosition: null }))
									}
					)
				)
		)
	);
	const screen = render(DiscussionPanel, {
		roomName: 'test',
		userId: 100,
		currentRound: 1,
		phase: 'action'
	});
	await expect.element(screen.getByRole('button', { name: '查看座位 ›' })).toBeEnabled();
	inDiscussion = true;
	await screen.rerender({ phase: 'discussion' });
	await expect
		.element(screen.getByRole('button', { name: '依發言', exact: true }))
		.toHaveAttribute('aria-pressed', 'true');
});

it('loads the current round when action enters discussion after viewing earlier notes', async () => {
	let inDiscussion = false;
	const fetchMock = vi.fn(async (url: string) => {
		if (url.includes('discussion-notes')) return new Response(JSON.stringify({ notes: [] }));
		const requestedRound = new URL(url, location.origin).searchParams.get('round');
		return new Response(
			JSON.stringify({
				...data,
				round: Number(requestedRound ?? 2),
				availableRounds: [1, 2],
				notesAvailable: inDiscussion
			})
		);
	});
	vi.stubGlobal('fetch', fetchMock);
	const screen = render(DiscussionPanel, {
		roomName: 'test',
		userId: 100,
		currentRound: 2,
		phase: 'action'
	});

	await screen.getByRole('button', { name: '私人筆記', exact: true }).click();
	const roundSelect = screen.getByRole('combobox', { name: '筆記輪次' });
	await expect.element(roundSelect).toHaveValue('2');
	await roundSelect.selectOptions('1');
	await expect.element(roundSelect).toHaveValue('1');

	inDiscussion = true;
	await screen.rerender({ phase: 'discussion' });
	await expect
		.poll(
			() =>
				fetchMock.mock.calls.filter(([url]) => url === '/api/room/test/discussion?round=2').length
		)
		.toBe(2);
	await expect.element(screen.getByRole('combobox', { name: '筆記輪次' })).toHaveValue('2');
	expect(fetchMock).toHaveBeenCalledWith('/api/room/test/discussion?round=2', expect.anything());
});

it('loads the latest round when opening a finished game', async () => {
	const fetchMock = vi.fn(async (url: string) => {
		return new Response(
			JSON.stringify(
				url.includes('discussion-notes')
					? { notes: [] }
					: { ...data, round: 3, availableRounds: [1, 2, 3], editable: false }
			)
		);
	});
	vi.stubGlobal('fetch', fetchMock);

	render(DiscussionPanel, {
		roomName: 'test',
		userId: 100,
		currentRound: 1,
		phase: 'finished'
	});

	await vi.waitFor(() => {
		expect(fetchMock.mock.calls.some(([url]) => url === '/api/room/test/discussion')).toBe(true);
	});
	expect(fetchMock.mock.calls.some(([url]) => url === '/api/room/test/discussion?round=1')).toBe(
		false
	);
});

it('shows both positions, edits privately, and keeps the claim when switching views and sort', async () => {
	let note: DiscussionNote = emptyNote(1);
	vi.stubGlobal(
		'fetch',
		vi.fn(async (url: string, options?: RequestInit) => {
			if (options?.method === 'PATCH') {
				const patch = JSON.parse(options.body as string) as NotePatch;
				note = { ...applyNoteChange(note, patch.change), version: note.version + 1 };
				return new Response(JSON.stringify({ conflict: false, note }));
			}
			return new Response(
				JSON.stringify(url.includes('discussion-notes') ? { notes: [note] } : data)
			);
		})
	);
	const screen = render(DiscussionPanel, {
		roomName: 'test',
		userId: 100,
		currentRound: 1,
		phase: 'discussion'
	});
	await expect.element(screen.getByText('私人筆記・只有你看得到')).toBeVisible();
	await screen.getByRole('button', { name: /發言 1.*小安/ }).click();
	await expect.element(screen.getByRole('button', { name: /發言 1 行動 2 小安/ })).toBeVisible();
	const ratClaim = screen.getByRole('group', { name: '記錄小安的鼠首說法' });
	const fake = ratClaim.getByRole('button', { name: '偽', exact: true });
	await fake.click();
	await expect.poll(() => note.artifactClaims['10']).toBe('fake');
	// 再點一次取消，誤點時不必另外找清除按鈕
	await fake.click();
	await expect.poll(() => note.artifactClaims['10']).toBeUndefined();
	await fake.click();
	await expect.poll(() => note.artifactClaims['10']).toBe('fake');
	await screen.getByRole('button', { name: '依行動', exact: true }).click();
	// 依行動順序時只判斷陣營，不能記錄獸首說法
	const groups = screen.getByRole('group', { name: /的陣營判斷$/ }).elements();
	expect(groups.map((group) => group.getAttribute('aria-label'))).toEqual([
		'小美的陣營判斷',
		'小安的陣營判斷'
	]);
	await expect.element(screen.getByRole('group', { name: /說法$/ })).not.toBeInTheDocument();
	// 判斷時看得到這位玩家說了什麼
	await expect.element(screen.getByText('鼠 偽', { exact: true })).toBeVisible();
	await screen
		.getByRole('group', { name: '小美的陣營判斷' })
		.getByRole('button', { name: '偏好人', exact: true })
		.click();
	await screen.getByRole('button', { name: '依發言', exact: true }).click();
	await expect.element(screen.getByRole('group', { name: '記錄小安的鼠首說法' })).toBeVisible();
	await expect
		.element(
			screen
				.getByRole('group', { name: '小美的陣營判斷' })
				.getByRole('button', { name: '偏好人', exact: true })
		)
		.toHaveAttribute('aria-pressed', 'true');
	await screen.getByRole('button', { name: '按獸首對照', exact: true }).click();
	const table = screen.getByRole('table', { name: '按獸首對照' });
	const cells = (row: RegExp) =>
		[...table.getByRole('row', { name: row }).element().querySelectorAll('td')].map((cell) =>
			(cell.querySelector('[aria-label]')?.getAttribute('aria-label') ?? cell.textContent)!.trim()
		);
	expect(cells(/^我的鑑定/)).toEqual(['真', '偽', '無法鑑定', '未鑑定']);
	expect(cells(/^小安（你）/)).toEqual(['偽', '未記錄', '未記錄', '未記錄']);
	await expect.element(table.getByRole('row', { name: /^小美（你）/ })).not.toBeInTheDocument();
	for (const width of [375, 390, 430]) {
		await page.viewport(width, 844);
		expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width);
	}
});

it('keeps four own results in one compact row on phones and places reference beside notes on desktop', async () => {
	vi.stubGlobal(
		'fetch',
		vi.fn(
			async (url: string) =>
				new Response(
					JSON.stringify(
						url.includes('discussion-notes')
							? { notes: [{ ...emptyNote(1), artifactClaims: { 10: 'fake' } }] }
							: data
					)
				)
		)
	);
	const screen = render(DiscussionPanel, {
		roomName: 'test',
		userId: 100,
		currentRound: 1,
		phase: 'discussion'
	});
	const reference = screen.getByRole('region', { name: '本輪獸首・我的鑑定' });
	await expect.element(reference).toBeVisible();
	for (const [animal, result] of [
		['鼠', '真'],
		['牛', '偽'],
		['虎', '無法鑑定'],
		['兔', '未鑑定']
	]) {
		await expect
			.element(reference.getByRole('listitem', { name: `${animal}首：${result}` }))
			.toBeVisible();
	}
	for (const width of [375, 390, 430]) {
		await page.viewport(width, 844);
		const tiles = reference
			.getByRole('listitem')
			.elements()
			.map((el) => el.getBoundingClientRect());
		expect(tiles).toHaveLength(4);
		expect(new Set(tiles.map((tile) => Math.round(tile.top))).size).toBe(1);
		expect(reference.element().getBoundingClientRect().height).toBeLessThanOrEqual(150);
		expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width);
	}
	await page.viewport(1280, 900);
	const left = reference.element().getBoundingClientRect();
	const right = screen
		.getByRole('button', { name: '按玩家記錄', exact: true })
		.element()
		.getBoundingClientRect();
	expect(left.right).toBeLessThanOrEqual(right.left);
	await screen.getByRole('button', { name: /發言 1.*小安/ }).click();
	const first = screen
		.getByRole('group', { name: '記錄小安的鼠首說法' })
		.element()
		.getBoundingClientRect();
	const second = screen
		.getByRole('group', { name: '記錄小安的牛首說法' })
		.element()
		.getBoundingClientRect();
	expect(Math.round(first.top)).toBe(Math.round(second.top));
	expect(first.right).toBeLessThan(second.left);
});

it('marks attacked for the whole round and allows correcting it', async () => {
	let note: DiscussionNote = {
		...emptyNote(1),
		artifactClaims: { 10: 'genuine' },
		memo: '保留備註'
	};
	vi.stubGlobal(
		'fetch',
		vi.fn(async (url: string, options?: RequestInit) => {
			if (options?.method === 'PATCH') {
				const patch = JSON.parse(options.body as string) as NotePatch;
				note = { ...applyNoteChange(note, patch.change), version: note.version + 1 };
				return new Response(JSON.stringify({ conflict: false, note }));
			}
			return new Response(
				JSON.stringify(url.includes('discussion-notes') ? { notes: [note] } : data)
			);
		})
	);
	const screen = render(DiscussionPanel, {
		roomName: 'test',
		userId: 100,
		currentRound: 1,
		phase: 'discussion'
	});
	await screen.getByRole('button', { name: /發言 1.*小安/ }).click();
	await expect
		.element(screen.getByRole('checkbox', { name: '自述被攻擊' }))
		.not.toBeInTheDocument();
	const attacked = screen
		.getByRole('group', { name: '記錄小安整輪被攻擊' })
		.getByRole('button', { name: '被攻擊・無法鑑定', exact: true });
	const claim = (animal: string, name: string) =>
		screen
			.getByRole('group', { name: `記錄小安的${animal}首說法` })
			.getByRole('button', { name, exact: true });
	await expect.element(claim('鼠', '真')).toHaveAttribute('aria-pressed', 'true');
	await attacked.click();
	await expect.poll(() => note.claimedAttacked).toBe(true);
	await expect.element(attacked).toHaveAttribute('aria-pressed', 'true');
	await expect.element(claim('鼠', '真')).toHaveAttribute('aria-pressed', 'false');
	expect(note.artifactClaims).toEqual({});
	expect(note.memo).toBe('保留備註');
	await attacked.click();
	await expect.poll(() => note.claimedAttacked).toBe(false);
	await attacked.click();
	await expect.poll(() => note.claimedAttacked).toBe(true);
	await claim('鼠', '偽').click();
	await expect.poll(() => note.claimedAttacked).toBe(false);
	expect(note.artifactClaims).toEqual({ 10: 'fake' });
	await expect.element(attacked).toHaveAttribute('aria-pressed', 'false');
	for (const width of [375, 390, 430]) {
		await page.viewport(width, 844);
		expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width);
		for (const button of screen.getByRole('group').getByRole('button').elements()) {
			const box = button.getBoundingClientRect();
			expect(box.width).toBeGreaterThanOrEqual(44);
			expect(box.height).toBeGreaterThanOrEqual(44);
			expect(box.right).toBeLessThanOrEqual(width);
		}
	}
});

it('沒有座位的舊局只能依行動排序，仍可記錄獸首說法', async () => {
	vi.stubGlobal(
		'fetch',
		vi.fn(
			async (url: string) =>
				new Response(
					JSON.stringify(
						url.includes('discussion-notes')
							? { notes: [] }
							: {
									...data,
									seatOrder: null,
									players: data.players.map((player) => ({
										...player,
										seatPosition: null,
										speakingPosition: null
									}))
								}
					)
				)
		)
	);
	const screen = render(DiscussionPanel, {
		roomName: 'test',
		userId: 100,
		currentRound: 1,
		phase: 'discussion'
	});
	await screen.getByRole('button', { name: /小安/ }).click();
	await expect.element(screen.getByRole('group', { name: '記錄小安的鼠首說法' })).toBeVisible();
});

it.each(['action', 'discussion'])(
	'%s 階段有多個回合可選時，頂端一排不會斷行或溢出',
	async (phase) => {
		const notesAvailable = phase === 'discussion';
		vi.stubGlobal(
			'fetch',
			vi.fn(
				async (url: string) =>
					new Response(
						JSON.stringify(
							url.includes('discussion-notes')
								? { notes: [] }
								: {
										...data,
										round: 3,
										availableRounds: notesAvailable ? [1, 2, 3] : [1, 2],
										notesAvailable
									}
						)
					)
			)
		);
		await page.viewport(390, 844);
		const screen = render(DiscussionPanel, {
			roomName: 'test',
			userId: 100,
			currentRound: 3,
			phase
		});
		if (!notesAvailable)
			await screen.getByRole('button', { name: '私人筆記', exact: true }).click();
		const select = screen.getByRole('combobox', { name: '筆記輪次' });
		await expect.element(select).toHaveValue('3');
		const title = notesAvailable
			? screen.getByRole('heading', { name: '第 3 輪・討論' })
			: screen.getByRole('button', { name: '收起筆記', exact: true });
		const seats = screen.getByRole('button', { name: '查看座位 ›' });
		for (const width of [320, 375, 390, 430]) {
			await page.viewport(width, 844);
			expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width);
			const boxes = [title, select, seats].map((item) => item.element().getBoundingClientRect());
			for (const box of boxes) {
				expect(box.height).toBeLessThanOrEqual(48);
				expect(box.right).toBeLessThanOrEqual(width);
			}
			const [first, , last] = boxes;
			expect(Math.abs(first.top + first.height / 2 - (last.top + last.height / 2))).toBeLessThan(2);
		}
	}
);

it('回看先前回合時顯示鎖定說明，且不能修改', async () => {
	vi.stubGlobal(
		'fetch',
		vi.fn(async (url: string) => {
			const round = Number(new URL(url, location.origin).searchParams.get('round') ?? 2);
			return new Response(
				JSON.stringify(
					url.includes('discussion-notes')
						? { notes: [{ ...emptyNote(2), alignment: 'bad' }] }
						: { ...data, round, availableRounds: [1, 2], editable: round === 2 }
				)
			);
		})
	);
	const screen = render(DiscussionPanel, {
		roomName: 'test',
		userId: 100,
		currentRound: 2,
		phase: 'discussion'
	});
	const good = screen
		.getByRole('group', { name: '小美的陣營判斷' })
		.getByRole('button', { name: '偏好人', exact: true });
	await expect.element(good).toBeEnabled();
	await expect.element(screen.getByText(/輪已結束/)).not.toBeInTheDocument();
	await screen.getByRole('combobox', { name: '筆記輪次' }).selectOptions('1');
	await expect.element(screen.getByText('🔒 第 1 輪已結束，筆記只能查看。')).toBeVisible();
	await expect.element(good).toBeDisabled();
});

it('投票時不必打開筆記就看得到本輪自己的鑑定，回看先前回合也不會換掉', async () => {
	vi.stubGlobal(
		'fetch',
		vi.fn(async (url: string) => {
			const round = Number(new URL(url, location.origin).searchParams.get('round') ?? 2);
			return new Response(
				JSON.stringify(
					url.includes('discussion-notes')
						? { notes: [] }
						: {
								...data,
								round,
								availableRounds: [1, 2],
								myClaims: round === 2 ? { 10: 'genuine' } : { 10: 'fake' }
							}
				)
			);
		})
	);
	const screen = render(DiscussionPanel, {
		roomName: 'test',
		userId: 100,
		currentRound: 2,
		phase: 'voting'
	});
	const mine = (result: string) => screen.getByRole('listitem', { name: `鼠首：${result}` });
	await expect.element(mine('真')).toBeVisible();
	await screen.getByRole('button', { name: '私人筆記', exact: true }).click();
	await screen.getByRole('combobox', { name: '筆記輪次' }).selectOptions('1');
	await expect.element(mine('偽')).toBeVisible();
	await screen.getByRole('button', { name: '收起筆記', exact: true }).click();
	await expect.element(mine('真')).toBeVisible();
	await expect.element(mine('偽')).not.toBeInTheDocument();
});

it.each(['依發言', '依行動'])('%s可以猜角色，並直接顯示在好壞人判斷上', async (order) => {
	let note = emptyNote(2);
	vi.stubGlobal(
		'fetch',
		vi.fn(async (url: string, options?: RequestInit) => {
			if (options?.method === 'PATCH') {
				const patch = JSON.parse(options.body as string) as NotePatch;
				note = { ...applyNoteChange(note, patch.change), version: note.version + 1 };
				return new Response(JSON.stringify({ conflict: false, note }));
			}
			return new Response(
				JSON.stringify(url.includes('discussion-notes') ? { notes: [note] } : data)
			);
		})
	);
	const screen = render(DiscussionPanel, {
		roomName: 'test',
		userId: 100,
		currentRound: 1,
		phase: 'discussion'
	});
	await screen.getByRole('button', { name: order, exact: true }).click();
	await screen.getByRole('button', { name: /小美/ }).click();
	const suspects = screen.getByRole('group', { name: '猜小美的角色' });
	expect(
		suspects
			.getByRole('button')
			.elements()
			.map((b) => b.textContent)
	).toEqual(['老朝奉', '藥不然']);
	await suspects.getByRole('button', { name: '老朝奉', exact: true }).click();
	await expect.poll(() => note).toMatchObject({ roleGuess: '老朝奉', alignment: 'bad' });
	const judgment = screen.getByRole('group', { name: '小美的陣營判斷' });
	await expect
		.element(judgment.getByRole('button', { name: '偏壞人：老朝奉' }))
		.toHaveTextContent('老朝奉');
	for (const width of [320, 375, 390, 430]) {
		await page.viewport(width, 844);
		expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width);
	}
	await judgment.getByRole('button', { name: '偏好人', exact: true }).click();
	await expect.poll(() => note).toMatchObject({ roleGuess: null, alignment: 'good' });
});

it('壞人陣營只能猜許愿與方震', async () => {
	vi.stubGlobal(
		'fetch',
		vi.fn(
			async (url: string) =>
				new Response(
					JSON.stringify(
						url.includes('discussion-notes') ? { notes: [] } : { ...data, ownerCamp: 'bad' }
					)
				)
		)
	);
	const screen = render(DiscussionPanel, {
		roomName: 'test',
		userId: 100,
		currentRound: 1,
		phase: 'discussion'
	});
	await screen.getByRole('button', { name: /發言 2.*小美/ }).click();
	const targets = screen.getByRole('group', { name: '猜小美的角色' }).getByRole('button');
	await expect.element(targets.first()).toBeVisible();
	expect(targets.elements().map((button) => button.textContent)).toEqual(['許愿', '方震']);
});
