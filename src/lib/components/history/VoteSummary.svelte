<script lang="ts">
	import { useI18n } from '$lib/i18n';
	import ClaimBadge from '$lib/components/game/ClaimBadge.svelte';
	import type { HistoryVoting } from '$lib/types/action-history';
	import { zodiacImage } from '$lib/utils/discussion';

	const t = useI18n();
	/** 一輪的投票結果：依名次排列，並列出每個獸首由誰投了幾枚 */
	let { voting }: { voting: HistoryVoting } = $props();
	const artifacts = $derived(
		[...voting.artifacts].sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99) || b.votes - a.votes)
	);
</script>

<ul class="artifacts">
	{#each artifacts as artifact (artifact.id)}
		<li class:selected={artifact.rank !== null}>
			<img src={zodiacImage(artifact.animal)} alt="" />
			<div class="copy">
				<div class="heading">
					<strong>{$t.names.animal(artifact.animal)}</strong>
					{#if artifact.rank === 1}
						<span class="rank">{$t.history.firstPlace}</span>
						<span class="muted">{$t.history.notRevealed}</span>
					{:else if artifact.rank === 2}
						<span class="rank">{$t.history.secondPlace}</span>
						<ClaimBadge claim={voting.secondPlace.isGenuine ? 'genuine' : 'fake'} />
					{:else}
						<span class="muted">{$t.common.notSelected}</span>
					{/if}
				</div>
				{#if artifact.colorBreakdown.length > 0}
					<ul class="chips">
						{#each artifact.colorBreakdown as chip (chip.playerId)}
							<li>
								<span class="dot" style:background={chip.colorCode}></span>{chip.nickname}
								<b>×{chip.chips}</b>
							</li>
						{/each}
					</ul>
				{/if}
			</div>
			<span class="votes">{$t.common.votes(artifact.votes)}</span>
		</li>
	{/each}
</ul>

<style>
	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.artifacts {
		display: grid;
		gap: 6px;
	}
	.artifacts > li {
		display: grid;
		grid-template-columns: 36px minmax(0, 1fr) auto;
		align-items: center;
		gap: 10px;
		padding: 6px 10px;
		border: 1px solid #79633c66;
		border-radius: 8px;
	}
	.artifacts > .selected {
		border-color: #c6a664;
		background: #c6a66414;
	}
	img {
		width: 36px;
		height: 36px;
		border-radius: 6px;
		object-fit: cover;
	}
	.copy {
		display: grid;
		gap: 4px;
		min-width: 0;
	}
	.heading {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 2px 8px;
	}
	.rank {
		color: #dec18a;
		font-size: 0.8125rem;
		font-weight: 600;
	}
	.muted {
		color: #c8c1b4;
		font-size: 0.8125rem;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 2px 10px;
		color: #c8c1b4;
		font-size: 0.8125rem;
	}
	.chips li {
		display: inline-flex;
		align-items: center;
		gap: 4px;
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
	.votes {
		font-weight: 700;
		white-space: nowrap;
	}
</style>
