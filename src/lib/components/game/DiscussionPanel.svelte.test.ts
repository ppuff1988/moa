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
	// 發言時先點開玩家才判斷；整列都能點
	await heading.click();
	const judgment = screen.getByRole('group', { name: '小美的陣營判斷' });
	const expectChosen = (name: string) =>
		expect
			.element(judgment.getByRole('button', { name, exact: true }))
			.toHaveAttribute('aria-pressed', 'true');
	await expectChosen('未知');
	await judgment.getByRole('button', { name: '壞人', exact: true }).click();
	await expectChosen('壞人');
	await expect.poll(() => note.version).toBe(1);
	// 收起後以標籤顯示判斷
	await heading.click();
	await expect.element(judgment).not.toBeInTheDocument();
	await expect.element(screen.getByRole('button', { name: /小美.*壞人/ })).toBeVisible();
	await heading.click();
	await screen.getByRole('button', { name: '依行動', exact: true }).click();
	await expectChosen('壞人');
	await screen.getByRole('button', { name: '按獸首對照', exact: true }).click();
	await screen.getByRole('button', { name: '按玩家記錄', exact: true }).click();
	await screen.getByRole('button', { name: '依發言', exact: true }).click();
	await expectChosen('壞人');
	await judgment.getByRole('button', { name: '未知', exact: true }).click();
	await expectChosen('未知');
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
	await heading.click();
	const judgment = screen.getByRole('group', { name: '小美的陣營判斷' });
	await expect
		.element(judgment.getByRole('button', { name: '好人', exact: true }))
		.toHaveAttribute('aria-pressed', 'true');
	for (const label of ['好人', '未知', '壞人']) {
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
	const fake = ratClaim.getByRole('button', { name: '贗品', exact: true });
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
	await expect.element(screen.getByText('鼠 贗品', { exact: true })).toBeVisible();
	await screen
		.getByRole('group', { name: '小美的陣營判斷' })
		.getByRole('button', { name: '好人', exact: true })
		.click();
	await screen.getByRole('button', { name: '依發言', exact: true }).click();
	await expect.element(screen.getByRole('group', { name: '記錄小安的鼠首說法' })).toBeVisible();
	await screen.getByRole('button', { name: /發言 2.*小美/ }).click();
	await expect
		.element(
			screen
				.getByRole('group', { name: '小美的陣營判斷' })
				.getByRole('button', { name: '好人', exact: true })
		)
		.toHaveAttribute('aria-pressed', 'true');
	await screen.getByRole('button', { name: '按獸首對照', exact: true }).click();
	const table = screen.getByRole('table', { name: '按獸首對照' });
	const cells = (row: RegExp) =>
		[...table.getByRole('row', { name: row }).element().querySelectorAll('td')].map((cell) =>
			(cell.querySelector('[aria-label]')?.getAttribute('aria-label') ?? cell.textContent)!.trim()
		);
	expect(cells(/^我的鑑定/)).toEqual(['真品', '贗品', '無法鑑定', '未鑑定']);
	expect(cells(/^小安（你）/)).toEqual(['贗品', '未記錄', '未記錄', '未記錄']);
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
		['鼠', '真品'],
		['牛', '贗品'],
		['虎', '無法鑑定'],
		['兔', '未鑑定']
	]) {
		await expect
			.element(reference.getByRole('listitem', { name: `${animal}首：${result}` }))
			.toBeVisible();
	}
	for (const width of [320, 375, 390, 430]) {
		await page.viewport(width, 844);
		const tiles = reference
			.getByRole('listitem')
			.elements()
			.map((el) => el.getBoundingClientRect());
		expect(tiles).toHaveLength(4);
		expect(new Set(tiles.map((tile) => Math.round(tile.top))).size).toBe(1);
		expect(reference.element().getBoundingClientRect().height).toBeLessThanOrEqual(150);
		// 「無法鑑定」等較長的結果不會超出自己那一格
		for (const tile of reference.getByRole('listitem').elements()) {
			const box = tile.getBoundingClientRect();
			for (const child of tile.querySelectorAll('img, .result, .claim-badge')) {
				const inner = child.getBoundingClientRect();
				expect(inner.left).toBeGreaterThanOrEqual(box.left - 0.5);
				expect(inner.right).toBeLessThanOrEqual(box.right + 0.5);
			}
		}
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
	await expect.element(claim('鼠', '真品')).toHaveAttribute('aria-pressed', 'true');
	await attacked.click();
	await expect.poll(() => note.claimedAttacked).toBe(true);
	await expect.element(attacked).toHaveAttribute('aria-pressed', 'true');
	await expect.element(claim('鼠', '真品')).toHaveAttribute('aria-pressed', 'false');
	expect(note.artifactClaims).toEqual({});
	expect(note.memo).toBe('保留備註');
	await attacked.click();
	await expect.poll(() => note.claimedAttacked).toBe(false);
	await attacked.click();
	await expect.poll(() => note.claimedAttacked).toBe(true);
	await claim('鼠', '贗品').click();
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
	await screen.getByRole('button', { name: /發言 2.*小美/ }).click();
	const good = screen
		.getByRole('group', { name: '小美的陣營判斷' })
		.getByRole('button', { name: '好人', exact: true });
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
	await expect.element(mine('真品')).toBeVisible();
	await screen.getByRole('button', { name: '私人筆記', exact: true }).click();
	await screen.getByRole('combobox', { name: '筆記輪次' }).selectOptions('1');
	await expect.element(mine('贗品')).toBeVisible();
	await screen.getByRole('button', { name: '收起筆記', exact: true }).click();
	await expect.element(mine('真品')).toBeVisible();
	await expect.element(mine('贗品')).not.toBeInTheDocument();
});

it.each(['依發言', '依行動'])('%s可以猜角色，並一併標記陣營', async (order) => {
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
	const judgment = screen.getByRole('group', { name: '小美的陣營判斷' });
	// 依行動時按「壞人」就會帶出可猜的角色
	if (order === '依行動') await judgment.getByRole('button', { name: '壞人' }).click();
	else await screen.getByRole('button', { name: /小美/ }).click();
	const suspects = screen.getByRole('group', { name: '猜小美的角色' });
	await expect.element(suspects).toBeVisible();
	expect(
		suspects
			.getByRole('button')
			.elements()
			.map((b) => b.textContent)
	).toEqual(['老朝奉', '藥不然']);
	await suspects.getByRole('button', { name: '老朝奉', exact: true }).click();
	await expect.poll(() => note).toMatchObject({ roleGuess: '老朝奉', alignment: 'bad' });
	await expect
		.element(
			judgment.getByRole('button', {
				name: order === '依行動' ? '壞人：老朝奉' : '壞人',
				exact: true
			})
		)
		.toHaveAttribute('aria-pressed', 'true');
	if (order === '依發言')
		await expect
			.element(screen.getByRole('button', { name: /小美.*壞人：\s*老朝奉/ }))
			.toBeVisible();
	if (order === '依行動') {
		// 選好角色自動收起，再點一次可以重新打開修改
		const chosen = judgment.getByRole('button', { name: '壞人：老朝奉' });
		await expect.element(chosen).toHaveTextContent('老朝奉');
		await expect.element(suspects).not.toBeInTheDocument();
		await chosen.click();
		await expect.element(suspects).toBeVisible();
	}
	for (const width of [320, 375, 390, 430]) {
		await page.viewport(width, 844);
		expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width);
	}
	await judgment.getByRole('button', { name: '好人', exact: true }).click();
	await expect.poll(() => note).toMatchObject({ roleGuess: null, alignment: 'good' });
	if (order === '依行動') await expect.element(suspects).not.toBeInTheDocument();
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

it('展開後面的玩家時自動捲動，內容不會被底部固定的按鈕遮住', async () => {
	const players = Array.from({ length: 8 }, (_, index) => ({
		...data.players[0],
		playerId: index + 1,
		nickname: `玩家${index + 1}`,
		speakingPosition: index + 1,
		actionPosition: index + 1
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
	await page.viewport(390, 844);
	const screen = render(DiscussionPanel, {
		roomName: 'test',
		userId: 100,
		currentRound: 1,
		phase: 'discussion'
	});
	const footer = 90;
	const boxOf = (id: number) =>
		document.querySelector(`[data-player-id="${id}"]`)!.getBoundingClientRect();
	const visible = (id: number) => boxOf(id).top >= 0 && boxOf(id).bottom <= innerHeight - footer;
	const open = async (name: RegExp) => {
		const heading = screen.getByRole('button', { name });
		await expect.element(heading).toBeVisible();
		(heading.element() as HTMLElement).click();
	};
	document.body.style.paddingBottom = '100px';
	try {
		await open(/發言 5.*玩家5/);
		await expect.poll(() => visible(5)).toBe(true);
		// 前一位收起會讓版面往上移，接著點下一位也要完整看得到
		await open(/發言 6.*玩家6/);
		await expect.poll(() => visible(6)).toBe(true);
		await open(/發言 8.*玩家8/);
		await expect.poll(() => visible(8)).toBe(true);
	} finally {
		document.body.style.paddingBottom = '';
	}
});

it('每輪進入發言時回到「依發言」與筆記開頭，不沿用上一輪的操作', async () => {
	vi.stubGlobal(
		'fetch',
		vi.fn(async (url: string) => {
			const round = Number(new URL(url, location.origin).searchParams.get('round') ?? 1);
			return new Response(
				JSON.stringify(
					url.includes('discussion-notes')
						? { notes: [] }
						: { ...data, round, availableRounds: round === 1 ? [1] : [1, 2] }
				)
			);
		})
	);
	await page.viewport(390, 500);
	document.body.style.paddingBlock = '600px';
	try {
		const screen = render(DiscussionPanel, {
			roomName: 'test',
			userId: 100,
			currentRound: 1,
			phase: 'discussion'
		});
		const heading = screen.getByRole('button', { name: /發言 2.*小美/ });
		await heading.click();
		await expect.element(heading).toHaveAttribute('aria-expanded', 'true');
		await screen.getByRole('button', { name: '依行動', exact: true }).click();
		await screen.getByRole('button', { name: '按獸首對照', exact: true }).click();

		await screen.rerender({ phase: 'voting' });
		await screen.rerender({ currentRound: 2, phase: 'action' });
		window.scrollTo(0, 0);
		await screen.rerender({ phase: 'discussion' });

		await expect
			.element(screen.getByRole('button', { name: '按玩家記錄', exact: true }))
			.toHaveAttribute('aria-pressed', 'true');
		await expect
			.element(screen.getByRole('button', { name: '依發言', exact: true }))
			.toHaveAttribute('aria-pressed', 'true');
		await expect.element(heading).toHaveAttribute('aria-expanded', 'false');
		const panel = screen.getByRole('heading', { name: '第 2 輪・討論' });
		await expect.poll(() => Math.abs(panel.element().getBoundingClientRect().top)).toBeLessThan(40);
	} finally {
		document.body.style.paddingBlock = '';
	}
});
