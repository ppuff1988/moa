<script lang="ts">
	import { useI18n } from '$lib/i18n';
	import type { DiscussionData, DiscussionNote } from '$lib/types/discussion';
	import { claimedArtifacts, roundClaim } from '$lib/utils/discussion';
	import ClaimBadge from './ClaimBadge.svelte';

	const t = useI18n();
	/** 一位玩家對各獸首的說法；沒有記錄時不顯示內容 */
	let {
		note,
		artifacts
	}: {
		note: Pick<DiscussionNote, 'claimedAttacked' | 'claimedUnable' | 'artifactClaims'>;
		artifacts: DiscussionData['artifacts'];
	} = $props();
	const round = $derived(roundClaim(note));
</script>

<span class="claim-list">
	{#if round}
		<ClaimBadge claim={round} wholeRound />
	{:else}
		{#each claimedArtifacts(note, artifacts) as artifact (artifact.id)}
			<span class="claim-item"
				>{$t.names.animal(artifact.animal)}
				<ClaimBadge claim={note.artifactClaims[artifact.id]} /></span
			>
		{/each}
	{/if}
</span>

<style>
	.claim-list {
		display: inline-flex;
		flex-wrap: wrap;
		gap: 4px 10px;
		/* 說法是判斷的主要依據，比表格內的標籤大 */
		--claim-size: 0.875rem;
		font-size: 0.9375rem;
		font-weight: 600;
	}
	.claim-item {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		white-space: nowrap;
	}
</style>
