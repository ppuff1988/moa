<script lang="ts">
	import { useI18n } from '$lib/i18n';
	import type { IdentificationResults, ResultArtifact } from '$lib/types/final-result';
	import { scoreIdentifications, scoreRounds } from '$lib/utils/final-result';
	import RoundPicks from './RoundPicks.svelte';

	const t = useI18n();
	/** 逐項列出許愿陣營的得分，加總就是最後的總分 */
	let {
		artifacts,
		identifications
	}: { artifacts: ResultArtifact[]; identifications: IdentificationResults | null } = $props();
	const rounds = $derived(scoreRounds(artifacts));
	const entries = $derived(scoreIdentifications(identifications));
</script>

{#snippet score(points: number)}
	<span class="points" class:zero={points === 0}>+{points}</span>
{/snippet}

{#snippet person(name: string, colorCode: string | null)}
	<span class="person"
		><span class="dot" style:background={colorCode ?? '#aaa'}></span>{$t.names.identifiedPlayer(
			name
		)}</span
	>
{/snippet}

<ul class="items">
	{#each rounds as { round, selected, points } (round)}
		<li>
			<RoundPicks {round} picks={selected}>{@render score(points)}</RoundPicks>
		</li>
	{/each}
	{#each entries as { target, result, points } (target)}
		{@const picked = $t.names.identifiedPlayer(result.targetName ?? $t.finalResult.none)}
		<li class="identification-item">
			<div class="copy">
				<strong
					>{$t.finalResult.identifications[target][result.success ? 'found' : 'missed']}</strong
				>
				<span class="detail">
					{result.votes !== undefined && result.required !== undefined
						? $t.finalResult.pickedVotes(picked, result.votes, result.required)
						: $t.finalResult.picked(picked)}
				</span>
				{#if result.actualName && result.actualName !== result.targetName}
					<span class="detail"
						>{$t.finalResult.actual($t.names.identifiedPlayer(result.actualName))}</span
					>
				{/if}
			</div>
			{@render score(points)}
			{#if result.voteDetails && result.voteDetails.length > 1}
				<details>
					<summary>{$t.finalResult.viewVotes}</summary>
					<ul>
						{#each result.voteDetails as vote, index (index)}
							<li>
								{@render person(vote.voterName, vote.voterColorCode)}
								<span class="detail">{$t.finalResult.votedFor}</span>
								{@render person(vote.votedFor, vote.votedColorCode)}
							</li>
						{/each}
					</ul>
				</details>
			{/if}
		</li>
	{/each}
</ul>

<style>
	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.items {
		display: grid;
		gap: 6px;
	}
	.identification-item {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: center;
		gap: 4px 8px;
		padding: 8px 10px;
		border: 1px solid #79633c66;
		border-radius: 8px;
	}
	.points {
		min-width: 2rem;
		color: #f0d48e;
		font-size: 1.125rem;
		font-weight: 700;
		text-align: right;
	}
	.zero {
		color: #a9a294;
	}
	.copy {
		display: grid;
		gap: 2px;
		min-width: 0;
		overflow-wrap: anywhere;
	}
	strong {
		font-size: 0.9375rem;
	}
	.detail {
		color: #c8c1b4;
		font-size: 0.8125rem;
		line-height: 1.5;
	}
	details {
		grid-column: 1 / -1;
	}
	summary {
		min-height: 44px;
		color: #dec18a;
		font-size: 0.875rem;
		line-height: 44px;
		cursor: pointer;
	}
	details li {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 2px 8px;
		padding: 4px 0;
		font-size: 0.875rem;
	}
	.person {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		min-width: 0;
		overflow-wrap: anywhere;
	}
	.dot {
		flex: none;
		width: 10px;
		height: 10px;
		border: 1px solid #ffffff50;
		border-radius: 50%;
	}
</style>
