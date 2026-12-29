<script lang="ts">
	import { untrack } from 'svelte';
	import { useI18n } from '$lib/i18n';
	import { resolveText, type DisplayText } from '$lib/i18n/display-text';
	import DiscussionDialog from '$lib/components/game/DiscussionDialog.svelte';
	import MyActions from '$lib/components/history/MyActions.svelte';
	import TurnOrder from '$lib/components/history/TurnOrder.svelte';
	import VoteSummary from '$lib/components/history/VoteSummary.svelte';
	import type { ActionHistory } from '$lib/types/action-history';

	const t = useI18n();
	/** 行動歷史視窗：負責載入與切換回合，各區塊的內容由子元件顯示 */
	let { roomName, isOpen = $bindable(false) }: { roomName: string; isOpen?: boolean } = $props();

	let history = $state<ActionHistory | null>(null);
	let selectedRound = $state<number | null>(null);
	let error = $state<DisplayText | null>(null);
	let requestId = 0;
	const round = $derived(history?.rounds.find((item) => item.roundNumber === selectedRound));

	async function load() {
		const sequence = ++requestId;
		error = null;
		try {
			const response = await fetch(`/api/room/${encodeURIComponent(roomName)}/action-history`, {
				credentials: 'include'
			});
			const data = response.ok ? await response.json() : null;
			if (sequence !== requestId) return;
			if (!data?.success) {
				error = data?.error || ((m) => m.history.unavailable);
				return;
			}
			history = data;
			selectedRound = data.rounds.at(-1)?.roundNumber ?? null;
		} catch (cause) {
			if (sequence !== requestId) return;
			console.error('獲取行動歷史錯誤:', cause);
			error = (m) => m.history.networkError;
		}
	}

	// 每次打開都重新載入，並從最新一輪開始看；關閉後忽略還沒回來的回應
	$effect(() => {
		if (!isOpen) return;
		void roomName;
		untrack(() => {
			history = null;
			void load();
		});
		return () => {
			requestId++;
		};
	});
</script>

<DiscussionDialog open={isOpen} title={$t.history.title} onclose={() => (isOpen = false)}>
	{#if error}
		<p role="alert">{resolveText(error, $t)}</p>
	{:else if !history}
		<p role="status">{$t.history.loading}</p>
	{:else if !round}
		<p>{$t.history.noRounds}</p>
	{:else}
		{#if history.rounds.length > 1}
			<div class="rounds" role="group" aria-label={$t.history.chooseRound}>
				{#each history.rounds as { roundNumber } (roundNumber)}
					<button
						type="button"
						class:chosen={roundNumber === selectedRound}
						aria-pressed={roundNumber === selectedRound}
						onclick={() => (selectedRound = roundNumber)}>{$t.discussion.round(roundNumber)}</button
					>
				{/each}
			</div>
		{/if}
		<section>
			<h4>
				{$t.history.myActions}
				{#if round.myOrderIndex !== null}<small
						>{$t.discussion.actionPosition(round.myOrderIndex)}</small
					>{/if}
			</h4>
			<MyActions {round} />
		</section>
		<section>
			<h4>{$t.history.voteResult}</h4>
			{#if round.votingResult}<VoteSummary voting={round.votingResult} />
			{:else}<p>{$t.history.notVotedYet}</p>{/if}
		</section>
		{#if round.playerOrder.length > 0}
			<section>
				<h4>{$t.history.playerOrder}</h4>
				<TurnOrder
					players={round.playerOrder}
					selfId={history.playerInfo.id}
					label={$t.history.orderLabel(round.roundNumber)}
				/>
			</section>
		{/if}
	{/if}
</DiscussionDialog>

<style>
	.rounds {
		display: grid;
		grid-auto-columns: 1fr;
		grid-auto-flow: column;
	}
	button {
		min-height: 44px;
		border: 1px solid #79633c;
		background: #24221e;
		color: inherit;
		cursor: pointer;
	}
	button + button {
		border-left: 0;
	}
	button:first-child {
		border-radius: 8px 0 0 8px;
	}
	button:last-child {
		border-radius: 0 8px 8px 0;
	}
	.chosen {
		background: #c6a664;
		color: #1c1b19;
		font-weight: 600;
	}
	section + section,
	.rounds + section {
		margin-top: 1rem;
	}
	h4 {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 8px;
		margin: 0 0 6px;
		font-size: 0.9375rem;
		font-weight: 600;
	}
	small {
		color: #dec18a;
		font-size: 0.8125rem;
		font-weight: 400;
	}
	p {
		margin: 0;
		color: #c8c1b4;
		font-size: 0.875rem;
		line-height: 1.6;
	}
</style>
