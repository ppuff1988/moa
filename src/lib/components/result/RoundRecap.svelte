<script lang="ts">
	import { onMount } from 'svelte';
	import { useI18n } from '$lib/i18n';
	import type { HistoryRound } from '$lib/types/action-history';
	import RoundPicks from './RoundPicks.svelte';

	const t = useI18n();
	/** 等待公布時回顧三輪入選的獸首；只使用已公開的投票結果，讀取失敗就不顯示 */
	let { roomName }: { roomName: string } = $props();
	let rounds = $state<HistoryRound[]>([]);
	const recap = $derived(
		rounds.flatMap(({ roundNumber, votingResult }) =>
			votingResult
				? [
						{
							round: roundNumber,
							picks: votingResult.artifacts
								.filter(({ rank }) => rank === 1 || rank === 2)
								.sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0))
								.map(({ id, animal, rank }) => ({
									id,
									animal,
									isGenuine: rank === 2 ? votingResult.secondPlace.isGenuine : null
								}))
						}
					]
				: []
		)
	);

	onMount(() => {
		const controller = new AbortController();
		void (async () => {
			try {
				const response = await fetch(`/api/room/${encodeURIComponent(roomName)}/action-history`, {
					credentials: 'include',
					signal: controller.signal
				});
				const data = response.ok ? await response.json() : null;
				if (Array.isArray(data?.rounds)) rounds = data.rounds;
			} catch (error) {
				if (!controller.signal.aborted) console.error('獲取三輪回顧錯誤:', error);
			}
		})();
		return () => controller.abort();
	});
</script>

{#if recap.length > 0}
	<section aria-labelledby="round-recap-title">
		<h4 id="round-recap-title">{$t.finalResult.recapHeading}</h4>
		{#each recap as { round, picks } (round)}
			<RoundPicks {round} {picks} />
		{/each}
	</section>
{/if}

<style>
	section {
		display: grid;
		gap: 6px;
		margin-top: 6px;
		padding-top: 14px;
		border-top: 1px solid #79633c66;
	}
	h4 {
		margin: 0 0 2px;
		font-size: 0.9375rem;
		font-weight: 600;
	}
</style>
