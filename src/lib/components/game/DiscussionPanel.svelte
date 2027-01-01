<script lang="ts">
	import { onDestroy, tick, untrack } from 'svelte';
	import { useI18n } from '$lib/i18n';
	import { resolveText, type DisplayText } from '$lib/i18n/display-text';
	import type { DiscussionData } from '$lib/types/discussion';
	import { createDiscussionNotes } from '$lib/stores/discussionNotes';
	import { fetchDiscussion, fetchNotes, saveDiscussionNote } from '$lib/services/discussionService';
	import { emptyNote, hasClaim } from '$lib/utils/discussion';
	import DiscussionArtifacts from './DiscussionArtifacts.svelte';
	import DiscussionNotes from './DiscussionNotes.svelte';
	import ArtifactClaimsView from './ArtifactClaimsView.svelte';
	import SeatOrderDialog from './SeatOrderDialog.svelte';
	const t = useI18n();
	let {
		roomName,
		userId,
		currentRound,
		phase
	}: { roomName: string; userId: number; currentRound: number; phase: string } = $props();
	let data = $state<DiscussionData | null>(null);
	let selectedRound = $state(0);
	let visible = $state(false);
	let seatOpen = $state(false);
	let view: 'players' | 'artifacts' = $state('players');
	let sort: 'speaking' | 'action' = $state('speaking');
	let expanded: number | null = $state(null);
	let loading = $state(false);
	let errorMessage = $state<DisplayText>('');
	let scope = '';
	let lastRound = 0;
	let lastPhase = '';
	let requestId = 0;
	let destroyed = false;
	let panel: HTMLElement;
	let notes = $state(
		createDiscussionNotes('', async () => {
			throw new Error('尚未載入');
		})
	);
	// 投票時即使正在回看先前回合，也要顯示本輪自己的鑑定結果
	let currentResults = $state<DiscussionData | null>(null);
	const votingReference = $derived(
		phase === 'voting' && !visible && currentResults?.round === currentRound ? currentResults : null
	);
	const shown = $derived(phase === 'discussion' || visible);
	const effectiveSort = $derived(
		data?.players.some((p) => p.speakingPosition !== null) ? sort : 'action'
	);
	const sortedPlayers = $derived(
		data
			? [...data.players].sort((a, b) =>
					effectiveSort === 'speaking'
						? (a.speakingPosition ?? a.actionPosition ?? 99) -
							(b.speakingPosition ?? b.actionPosition ?? 99)
						: (a.actionPosition ?? 99) - (b.actionPosition ?? 99)
				)
			: []
	);
	// 只看目前顯示的回合；已鎖定回合的草稿無法再送出，不應一直影響本輪
	const visibleEntries = $derived(
		Object.entries($notes)
			.filter(([key]) => key.startsWith(`${data?.round}:`))
			.map(([, entry]) => entry)
	);
	const status = $derived(
		visibleEntries.some((e) => e.status === 'conflict')
			? $t.discussion.conflict
			: visibleEntries.some((e) => e.status === 'error')
				? $t.discussion.notSynced
				: visibleEntries.some((e) => e.status === 'saving')
					? $t.discussion.saving
					: $t.discussion.saved
	);

	async function load(round?: number) {
		const sequence = ++requestId;
		loading = true;
		errorMessage = '';
		try {
			const next = await fetchDiscussion(roomName, round);
			const result = next.notesAvailable ? await fetchNotes(roomName, next.round) : { notes: [] };
			if (destroyed || sequence !== requestId) return;
			const nextScope = `${userId}:${next.gameId}`;
			if (nextScope !== scope) {
				notes.destroy();
				let storage: Storage | undefined;
				try {
					storage = sessionStorage;
				} catch {
					/* Saving can work without local drafts. */
				}
				notes = createDiscussionNotes(
					nextScope,
					(patch) => saveDiscussionNote(roomName, patch),
					storage
				);
				scope = nextScope;
			}
			if (next.notesAvailable)
				notes.load(
					next.round,
					next.players.map(
						(p) =>
							result.notes.find((n) => n.subjectPlayerId === p.playerId) ?? emptyNote(p.playerId)
					)
				);
			data = next;
			if (next.round === currentRound) currentResults = next;
			selectedRound = next.round;
		} catch (error) {
			if (sequence === requestId && !destroyed)
				errorMessage = error instanceof Error ? error.message : (m) => m.discussion.loadFailed;
		} finally {
			if (sequence === requestId && !destroyed) loading = false;
		}
	}
	$effect(() => {
		const round = currentRound;
		void phase;
		void roomName;
		void userId;
		untrack(() => {
			const enteringDiscussion = phase === 'discussion' && lastPhase !== 'discussion';
			const arrivedFromEarlierPhase = enteringDiscussion && lastPhase !== '';
			if (enteringDiscussion) {
				// 每輪發言都從頭開始聽，不沿用上一輪停留的排序、視圖與展開的玩家
				selectedRound = round;
				view = 'players';
				sort = 'speaking';
				expanded = null;
			}
			const target = enteringDiscussion
				? round
				: phase === 'finished' && lastRound === 0
					? undefined
					: lastRound === round && selectedRound
						? selectedRound
						: round;
			lastRound = round;
			lastPhase = phase;
			void load(target).then(() => {
				if (enteringDiscussion) openFirstSpeaker();
				if (arrivedFromEarlierPhase) void scrollToTop();
			});
		});
	});
	/** 直接打開第一位還沒記錄的發言者；重新整理後也會接著上次的進度 */
	function openFirstSpeaker() {
		const discussion = data;
		if (destroyed || !discussion?.editable || !discussion.seatOrder || expanded !== null) return;
		expanded =
			sortedPlayers.find(({ playerId }) => {
				const note = $notes[`${discussion.round}:${playerId}`]?.note;
				return !note || !hasClaim(note, discussion.artifacts);
			})?.playerId ?? null;
	}
	/** 行動階段可能停在頁面下方；進入發言時回到筆記開頭 */
	async function scrollToTop() {
		await tick();
		if (destroyed || phase !== 'discussion') return;
		panel?.scrollIntoView({
			block: 'start',
			behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
		});
	}
	onDestroy(() => {
		destroyed = true;
		++requestId;
		notes.destroy();
	});
	// 只有一個回合時沒有東西可選，不佔用畫面
	const hasRoundChoice = $derived(
		!!data &&
			data.availableRounds.length > 0 &&
			(data.availableRounds.length > 1 || !data.availableRounds.includes(selectedRound))
	);
</script>

<section class="discussion" aria-label={$t.discussion.label} bind:this={panel}>
	<div class="topline">
		{#if phase === 'discussion'}<h2>{$t.discussion.heading(currentRound)}</h2>
		{:else}<button
				type="button"
				class="entry"
				aria-expanded={visible}
				onclick={() => (visible = !visible)}
				>{visible ? $t.discussion.hideNotes : $t.discussion.showNotes}</button
			>{/if}
		{#if shown && data && hasRoundChoice}
			<label class="round-select"
				><span class="visually-hidden">{$t.discussion.noteRound}</span>
				<select
					bind:value={selectedRound}
					disabled={loading}
					onchange={(event) => load(Number(event.currentTarget.value))}
				>
					{#if !data.availableRounds.includes(selectedRound)}<option value={selectedRound}
							>{$t.discussion.round(selectedRound)}</option
						>{/if}
					{#each data.availableRounds as round (round)}<option value={round}
							>{$t.discussion.round(round)}</option
						>{/each}
				</select></label
			>
		{/if}
		<button type="button" class="seat-link" disabled={!data} onclick={() => (seatOpen = true)}
			>{$t.discussion.viewSeats}</button
		>
	</div>
	{#if errorMessage}<div role="alert" class="error">
			{resolveText(errorMessage, $t)}<button
				type="button"
				onclick={() => load(selectedRound || currentRound)}>{$t.discussion.retry}</button
			>
		</div>{/if}
	{#if votingReference}
		<div class="voting-reference">
			<DiscussionArtifacts
				artifacts={votingReference.artifacts}
				myClaims={votingReference.myClaims}
			/>
		</div>
	{/if}
	<div hidden={!shown}>
		{#if data}
			<div
				class="discussion-layout"
				class:reference-repeated={!data.notesAvailable || view === 'artifacts'}
			>
				<aside class="reference" aria-label={$t.discussion.referenceLabel}>
					<DiscussionArtifacts artifacts={data.artifacts} myClaims={data.myClaims} />
				</aside>
				<div class="notebook">
					{#if data.notesAvailable}
						<div class="view-tabs" aria-label={$t.discussion.viewLabel}>
							<button
								type="button"
								class:active={view === 'players'}
								aria-pressed={view === 'players'}
								onclick={() => (view = 'players')}>{$t.discussion.byPlayer}</button
							>
							<button
								type="button"
								class:active={view === 'artifacts'}
								aria-pressed={view === 'artifacts'}
								onclick={() => (view = 'artifacts')}>{$t.discussion.byArtifact}</button
							>
						</div>
						<div class="list-tools">
							{#if view === 'players'}
								<div class="sort" role="group" aria-label={$t.discussion.sort}>
									<button
										type="button"
										disabled={!data.players.some((p) => p.speakingPosition !== null)}
										class:chosen={effectiveSort === 'speaking'}
										aria-pressed={effectiveSort === 'speaking'}
										onclick={() => (sort = 'speaking')}>{$t.discussion.bySpeaking}</button
									>
									<button
										type="button"
										class:chosen={effectiveSort === 'action'}
										aria-pressed={effectiveSort === 'action'}
										onclick={() => (sort = 'action')}>{$t.discussion.byAction}</button
									>
								</div>
							{/if}
							<div class="privacy">
								<span>{$t.discussion.privacy}</span><span role="status">{status}</span>
							</div>
						</div>
						{#if !data.editable}<p class="hint">
								{phase !== 'finished' && data.round < currentRound
									? $t.discussion.roundLocked(data.round)
									: $t.discussion.readOnly}
							</p>{/if}
						{#if view === 'players'}
							{#if !data.seatOrder}<p class="hint">{$t.discussion.noSeats}</p>{/if}
							<DiscussionNotes
								{data}
								players={sortedPlayers}
								entries={$notes}
								bind:expanded
								orderBy={effectiveSort}
								judging={effectiveSort === 'action' && !!data.seatOrder}
								onedit={(id, change, debounce) => {
									if (data?.editable) notes.edit(data.round, id, change, debounce);
								}}
								onretry={(id) => notes.retry(data!.round, id)}
								onresolve={(id, choice) => notes.resolve(data!.round, id, choice)}
							/>
						{:else}<ArtifactClaimsView {data} entries={$notes} />{/if}
					{:else}<p class="hint">{$t.discussion.availableAfterDiscussion}</p>{/if}
				</div>
			</div>
		{:else if loading}<p role="status">{$t.discussion.loading}</p>{/if}
	</div>
	{#if data}<SeatOrderDialog
			open={seatOpen}
			onclose={() => (seatOpen = false)}
			seatOrder={data.seatOrder}
			players={data.players}
			ownerPlayerId={data.ownerPlayerId}
		/>{/if}
</section>

<style>
	.discussion {
		color: #f5f1e8;
		margin: 0 0 1rem;
		min-width: 0;
	}
	.topline {
		display: flex;
		justify-content: space-between;
		gap: 12px;
		align-items: center;
		flex-wrap: wrap;
		margin-bottom: 12px;
	}
	/* 文字不斷行；放不下時由回合選單整個移到下一行 */
	.topline > * {
		flex-shrink: 0;
		white-space: nowrap;
	}
	h2 {
		font-size: 1.3rem;
		margin: 0;
	}
	button,
	select {
		min-height: 44px;
		border: 1px solid #79633c;
		border-radius: 8px;
		color: inherit;
		background: #24221e;
		padding: 8px 12px;
		cursor: pointer;
	}
	button:disabled {
		opacity: 0.45;
		cursor: default;
	}
	.seat-link {
		color: #dec18a;
		border: 0;
		background: transparent;
	}
	.round-select {
		min-width: 0;
		margin-right: auto;
	}
	.round-select select {
		max-width: 100%;
	}
	.visually-hidden {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}
	.voting-reference {
		margin-top: 8px;
	}
	.discussion-layout,
	.reference {
		display: grid;
		gap: 12px;
		align-items: start;
	}
	.reference,
	.notebook {
		min-width: 0;
	}
	@media (max-width: 768px) {
		.discussion {
			margin-bottom: 0.5rem;
		}
		.topline {
			gap: 8px;
			margin-bottom: 0;
		}
		.discussion-layout {
			gap: 8px;
			margin-top: 8px;
		}
	}
	@media (max-width: 360px) {
		.round-select {
			order: 1;
		}
	}
	@media (max-width: 480px) {
		.round-select:lang(en) {
			order: 1;
		}
	}
	/* 對照表與行動中的獸首卡已有相同資訊，手機上不重複顯示 */
	@media (max-width: 1023px) {
		.reference-repeated .reference {
			display: none;
		}
	}
	@media (min-width: 1024px) {
		.discussion-layout {
			grid-template-columns: minmax(300px, 360px) minmax(0, 1fr);
			gap: 24px;
		}
		.reference {
			position: sticky;
			top: 20px;
		}
	}
	.view-tabs {
		display: grid;
		grid-template-columns: 1fr 1fr;
		margin: 0 0 8px;
	}
	.view-tabs button {
		border-radius: 0;
	}
	.view-tabs button:first-child {
		border-radius: 8px 0 0 8px;
	}
	.view-tabs button:last-child {
		border-radius: 0 8px 8px 0;
	}
	.view-tabs .active {
		background: #c6a664;
		color: #1c1b19;
		font-weight: 600;
	}
	.list-tools {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		margin-bottom: 8px;
	}
	.privacy {
		display: flex;
		flex-wrap: wrap;
		justify-content: flex-end;
		gap: 2px 12px;
		min-width: 0;
		margin-left: auto;
		color: #c8c1b4;
		font-size: 0.75rem;
		text-align: right;
	}
	.privacy [role='status'] {
		color: #dec18a;
	}
	/* 英文按鈕較長，隱私說明移到下一行 */
	.list-tools:lang(en) {
		flex-wrap: wrap;
		gap: 8px 12px;
	}
	.sort {
		display: flex;
		flex-shrink: 0;
		font-size: 0.875rem;
	}
	.sort button:first-child {
		border-radius: 8px 0 0 8px;
	}
	.sort button:last-child {
		border-left: 0;
		border-radius: 0 8px 8px 0;
	}
	.chosen {
		background: #3b3427;
		color: #dec18a;
		font-weight: 600;
	}
	.hint {
		color: #c8c1b4;
		font-size: 0.875rem;
		line-height: 1.6;
		margin: 12px 0;
	}
	.error {
		display: flex;
		align-items: center;
		gap: 12px;
		color: #f3b6a9;
		margin: 12px 0;
	}
</style>
