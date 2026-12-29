<script lang="ts">
	import type { Snippet } from 'svelte';
	import { useI18n } from '$lib/i18n';
	import ClaimBadge from '$lib/components/game/ClaimBadge.svelte';
	import { zodiacImage } from '$lib/utils/discussion';

	const t = useI18n();
	/** 一輪入選的獸首；isGenuine 為 null 代表真偽尚未公開 */
	let {
		round,
		picks,
		children
	}: {
		round: number;
		picks: Array<{ id?: number; animal: string; isGenuine: boolean | null }>;
		children?: Snippet;
	} = $props();
</script>

<div class="round-card">
	<span class="round">{$t.discussion.round(round)}</span>
	<div class="picks">
		{#each picks as { id, animal, isGenuine } (id ?? animal)}
			<span class="artifact-item">
				<img src={zodiacImage(animal)} alt="" />
				{$t.names.animal(animal)}
				{#if isGenuine === null}
					<span class="muted">{$t.finalResult.unrevealed}</span>
				{:else}
					<ClaimBadge claim={isGenuine ? 'genuine' : 'fake'} />
				{/if}
			</span>
		{:else}
			<span class="muted">{$t.finalResult.emptyRound}</span>
		{/each}
	</div>
	{@render children?.()}
</div>

<style>
	.round-card {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		align-items: center;
		gap: 4px 8px;
		padding: 8px 10px;
		border: 1px solid #79633c66;
		border-radius: 8px;
		--claim-size: 0.8125rem;
	}
	.round {
		color: #dec18a;
		font-size: 0.875rem;
	}
	.picks {
		display: flex;
		flex-wrap: wrap;
		gap: 4px 12px;
	}
	.artifact-item {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		font-weight: 600;
	}
	img {
		width: 32px;
		height: 32px;
		border-radius: 6px;
		object-fit: cover;
	}
	.muted {
		color: #c8c1b4;
		font-size: 0.8125rem;
		font-weight: 400;
	}
</style>
