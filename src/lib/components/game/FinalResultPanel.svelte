<script lang="ts">
	import { useI18n } from '$lib/i18n';
	import RoleReveal from '$lib/components/result/RoleReveal.svelte';
	import ScoreBreakdown from '$lib/components/result/ScoreBreakdown.svelte';
	import type {
		IdentificationResults,
		ResultArtifact,
		ResultPlayer
	} from '$lib/types/final-result';
	import { WINNING_SCORE } from '$lib/utils/final-result';

	const t = useI18n();
	/** 完賽畫面：先說誰贏，再說分數怎麼來，最後公開角色 */
	let {
		winner,
		xuYuanScore,
		allArtifacts = [],
		players = [],
		identificationResults = null,
		selfId
	}: {
		winner: string;
		xuYuanScore: number;
		allArtifacts?: ResultArtifact[];
		players?: ResultPlayer[];
		identificationResults?: IdentificationResults | null;
		selfId?: number | string;
	} = $props();
	const winningCamp = $derived(winner === '許愿陣營' ? 'good' : 'bad');
	const ownCamp = $derived(
		selfId === undefined
			? undefined
			: players.find((player) => Number(player.id) === Number(selfId))?.camp
	);
</script>

<section class="final-result-panel" aria-labelledby="settlement-title">
	<header class={winningCamp}>
		{#if ownCamp}
			<p>{ownCamp === winningCamp ? $t.finalResult.youWon : $t.finalResult.youLost}</p>
		{/if}
		<h2 id="settlement-title" class="winner-title">
			{$t.names.camp(winner)}
			{$t.finalResult.wins}
		</h2>
		<div class="score-value">
			<span>{$t.finalResult.score}</span>
			<strong>{xuYuanScore}</strong>
			<span>{$t.finalResult.threshold(WINNING_SCORE)}</span>
		</div>
	</header>

	<section aria-labelledby="score-breakdown-title">
		<h3 id="score-breakdown-title">{$t.finalResult.breakdownHeading}</h3>
		<ScoreBreakdown artifacts={allArtifacts} identifications={identificationResults} />
	</section>

	<section aria-labelledby="player-roles-title">
		<h3 id="player-roles-title">{$t.finalResult.playersHeading}</h3>
		<RoleReveal {players} {selfId} />
	</section>
</section>

<style>
	.final-result-panel {
		display: grid;
		gap: 18px;
	}
	header {
		display: grid;
		justify-items: center;
		gap: 4px;
		padding: 16px 12px;
		border-radius: 10px;
		text-align: center;
	}
	.good {
		background: var(--camp-good-bg);
	}
	.bad {
		background: var(--camp-bad-bg);
	}
	h2,
	h3,
	p {
		margin: 0;
	}
	p {
		font-size: 0.9375rem;
	}
	h2 {
		font-size: 1.5rem;
		font-weight: 700;
		line-height: 1.4;
	}
	h3 {
		margin-bottom: 8px;
		font-size: 1rem;
		font-weight: 600;
	}
	.score-value {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		justify-content: center;
		gap: 0 10px;
		font-size: 0.875rem;
	}
	.score-value strong {
		font-size: 2.25rem;
		line-height: 1.2;
	}
</style>
