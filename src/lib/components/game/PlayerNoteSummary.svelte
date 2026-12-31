<script lang="ts">
	import { useI18n } from '$lib/i18n';
	import type { DiscussionData, DiscussionNote, DiscussionPlayer } from '$lib/types/discussion';
	import { hasClaim } from '$lib/utils/discussion';
	import AlignmentTag from './AlignmentTag.svelte';
	import ClaimList from './ClaimList.svelte';

	const t = useI18n();
	/** 一位玩家的順位、名字、說法與我的判斷；各種排序共用，只有主要順位不同 */
	let {
		player,
		note,
		artifacts,
		orderBy,
		isSelf = false,
		judging = false,
		expanded = false
	}: {
		player: DiscussionPlayer;
		note: DiscussionNote;
		artifacts: DiscussionData['artifacts'];
		orderBy: 'speaking' | 'action';
		isSelf?: boolean;
		/** 右側直接放好壞人選項時，不顯示標籤與箭頭 */
		judging?: boolean;
		expanded?: boolean;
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
		<strong>{player.nickname}{isSelf ? $t.notes.selfSuffix : ''}</strong>
		{#if hasClaim(note, artifacts)}<ClaimList {note} {artifacts} />{:else}<small
				>{note.memo ? $t.notes.hasMemo : $t.notes.empty}</small
			>{/if}
	</span>
	{#if !judging}
		<AlignmentTag {note} />
		<span class="arrow" class:open={expanded} aria-hidden="true"></span>
	{/if}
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
		flex: 1;
		justify-items: start;
		gap: 2px;
		min-width: 0;
	}
	strong {
		overflow-wrap: anywhere;
	}
	.arrow {
		flex: none;
		width: 9px;
		height: 9px;
		margin: 0 4px 4px 6px;
		border: solid #dec18a;
		border-width: 0 2px 2px 0;
		transform: rotate(45deg);
	}
	.arrow.open {
		margin-block: 4px 0;
		transform: rotate(225deg);
	}
	small {
		color: #c8c1b4;
		font-size: 0.8125rem;
	}
</style>
