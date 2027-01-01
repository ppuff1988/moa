<script lang="ts">
	import { onMount } from 'svelte';
	import { useI18n } from '$lib/i18n';
	import FinalResultPanel from '$lib/components/game/FinalResultPanel.svelte';
	import OptionPicker from '$lib/components/game/OptionPicker.svelte';
	import SegmentedTabs from '$lib/components/ui/SegmentedTabs.svelte';
	import { fetchGameReview } from '$lib/services/gameHistoryService';
	import type { GameReview } from '$lib/types/game-history';
	import MyActions from './MyActions.svelte';
	import RoundNotes from './RoundNotes.svelte';

	const t = useI18n();
	/** 單場回顧：結算結果，以及本人每輪的行動與筆記 */
	let { gameId }: { gameId: string } = $props();

	let review = $state<GameReview | null>(null);
	let failed = $state(false);
	let tab = $state<'result' | 'mine'>('result');
	let selectedRound = $state('1');
	let mounted = true;
	const round = $derived(
		review?.rounds.find(({ roundNumber }) => String(roundNumber) === selectedRound)
	);

	async function load() {
		failed = false;
		try {
			const data = await fetchGameReview(gameId);
			if (mounted) review = data;
		} catch (error) {
			if (!mounted) return;
			console.error('載入對局內容失敗:', error);
			failed = true;
		}
	}

	onMount(() => {
		void load();
		return () => {
			mounted = false;
		};
	});
</script>

<div class="review">
	{#if failed}
		<p role="alert">{$t.gameHistory.loadFailed}</p>
		<button type="button" class="btn-quiet" onclick={load}>{$t.userStats.reload}</button>
	{:else if !review}
		<p role="status">{$t.gameHistory.loading}</p>
	{:else}
		<SegmentedTabs
			label={$t.gameHistory.reviewLabel}
			tabs={[
				{ value: 'result', label: $t.gameHistory.result },
				{ value: 'mine', label: $t.gameHistory.mine }
			]}
			value={tab}
			onchange={(value) => (tab = value)}
		/>
		{#if tab === 'result'}
			<FinalResultPanel
				selfId={review.selfId}
				winner={review.winner}
				xuYuanScore={review.xuYuanScore}
				allArtifacts={review.allArtifacts}
				players={review.players}
				identificationResults={review.identificationResults}
			/>
		{:else}
			<OptionPicker
				label={$t.history.chooseRound}
				options={review.rounds.map(({ roundNumber }) => ({
					value: String(roundNumber),
					label: $t.discussion.round(roundNumber),
					tone: 'quiet'
				}))}
				value={selectedRound}
				onchange={(value) => (selectedRound = value ?? selectedRound)}
			/>
			<p>{$t.gameHistory.privacy}</p>
			{#if round}
				<section>
					<h3>{$t.history.myActions}</h3>
					<MyActions {round} />
				</section>
				<section>
					<h3>{$t.gameHistory.myNotes}</h3>
					<RoundNotes {round} players={review.players} selfId={review.selfId} />
				</section>
			{/if}
		{/if}
	{/if}
</div>

<style>
	.review {
		display: grid;
		/* 長暱稱不撐開視窗 */
		grid-template-columns: minmax(0, 1fr);
		gap: 18px;
	}
	h3 {
		margin: 0 0 8px;
		font-size: 1rem;
		font-weight: 600;
	}
	p {
		margin: 0;
		color: #c8c1b4;
		font-size: 0.8125rem;
	}
</style>
