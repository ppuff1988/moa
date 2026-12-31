<script lang="ts">
	import { useI18n } from '$lib/i18n';
	import type { DiscussionNote } from '$lib/types/discussion';

	const t = useI18n();
	/** 對一位玩家的判斷；有猜角色時直接顯示角色，還沒判斷就不顯示 */
	let { note }: { note: Pick<DiscussionNote, 'alignment' | 'roleGuess'> } = $props();
	const label = $derived($t.notes.alignments[note.alignment]);
	const role = $derived(note.roleGuess ? $t.names.role(note.roleGuess) : null);
</script>

{#if note.alignment !== 'unknown'}
	<span class="tag {note.alignment}"
		>{#if role}<span class="visually-hidden">{$t.notes.alignmentWithRole(label, '')}</span
			>{role}{:else}{label}{/if}</span
	>
{/if}

<style>
	.tag {
		/* 英文角色名較長，放不下時在空格換行 */
		flex: none;
		max-width: 6rem;
		padding: 4px 8px;
		border-radius: 6px;
		font-size: 0.875rem;
		font-weight: 700;
		line-height: 1.4;
		text-align: center;
		word-break: keep-all;
	}
	.good {
		background: var(--camp-good-bg);
		color: var(--camp-good);
	}
	.bad {
		background: var(--camp-bad-bg);
		color: var(--camp-bad);
	}
	.visually-hidden {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}
</style>
