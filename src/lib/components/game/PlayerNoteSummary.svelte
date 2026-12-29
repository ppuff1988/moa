<script lang="ts">
	import { useI18n } from '$lib/i18n';
	import type { DiscussionData, DiscussionNote, DiscussionPlayer } from '$lib/types/discussion';
	import { hasClaim } from '$lib/utils/discussion';
	import ClaimList from './ClaimList.svelte';

	const t = useI18n();
	/** 一位玩家的順位、名字與說法；各種排序共用，只有主要順位不同 */
	let {
		player,
		note,
		artifacts,
		orderBy,
		isSelf = false,
		expanded
	}: {
		player: DiscussionPlayer;
		note: DiscussionNote;
		artifacts: DiscussionData['artifacts'];
		orderBy: 'speaking' | 'action';
		isSelf?: boolean;
		expanded: boolean;
	} = $props();
	const labels = $derived({
		speaking: $t.discussion.speakingPosition(player.speakingPosition ?? '－'),
		action: $t.discussion.actionOrder(player.actionPosition ?? '－')
	});
</script>

<span class="summary">
	<span class="order">
		<span class="primary">{labels[orderBy]}</span>
		<span>{labels[orderBy === 'speaking' ? 'action' : 'speaking']}</span>
	</span>
	<span class="dot" style:background={player.colorCode ?? '#aaa'}></span>
	<span class="copy">
		<strong
			>{player.nickname}{isSelf ? $t.notes.selfSuffix : ''}<span class="arrow" aria-hidden="true"
				>{expanded ? '▴' : '▾'}</span
			></strong
		>
		{#if hasClaim(note, artifacts)}<ClaimList {note} {artifacts} />{:else}<small
				>{note.memo ? $t.notes.hasMemo : $t.notes.empty}</small
			>{/if}
	</span>
</span>

<style>
	.summary {
		display: flex;
		align-items: center;
		gap: 8px;
		min-width: 0;
		text-align: left;
	}
	.order {
		display: grid;
		flex: none;
		gap: 2px;
		color: #c8c1b4;
		font-size: 0.75rem;
		white-space: nowrap;
	}
	.primary {
		color: #dec18a;
		font-weight: 600;
	}
	.dot {
		flex: none;
		width: 12px;
		height: 12px;
		border: 1px solid #ffffff50;
		border-radius: 50%;
	}
	.copy {
		display: grid;
		justify-items: start;
		gap: 2px;
		min-width: 0;
	}
	strong {
		overflow-wrap: anywhere;
	}
	.arrow {
		margin-left: 6px;
		color: #dec18a;
	}
	small {
		color: #c8c1b4;
		font-size: 0.8125rem;
	}
</style>
