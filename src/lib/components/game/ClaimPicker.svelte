<script lang="ts">
	import { useI18n } from '$lib/i18n';
	import type { DiscussionData, DiscussionNote, NoteChange } from '$lib/types/discussion';
	import { claimOptions, zodiacImage } from '$lib/utils/discussion';
	import OptionPicker from './OptionPicker.svelte';

	const t = useI18n();
	/** 記錄一位玩家對各獸首的說法；點一次記錄，再點一次取消，不處理儲存 */
	let {
		nickname,
		note,
		artifacts,
		disabled = false,
		onchange
	}: {
		nickname: string;
		note: Pick<DiscussionNote, 'claimedAttacked' | 'artifactClaims'>;
		artifacts: DiscussionData['artifacts'];
		disabled?: boolean;
		onchange: (change: NoteChange) => void;
	} = $props();
	const options = $derived(
		claimOptions.map((claim) => ({ value: claim, label: $t.discussion.claims[claim], tone: claim }))
	);
	const attackedOption = $derived([
		{ value: 'attacked', label: $t.discussion.attackedUnable, tone: 'unable' } as const
	]);
</script>

<div class="claim-picker">
	{#each artifacts as artifact (artifact.id)}
		<div class="row">
			<img src={zodiacImage(artifact.animal)} alt="" />
			<span>{$t.names.animal(artifact.animal)}</span>
			<OptionPicker
				label={$t.notes.recordClaim(nickname, $t.common.artifactName(artifact.animal))}
				{options}
				value={note.claimedAttacked ? null : (note.artifactClaims[artifact.id] ?? null)}
				{disabled}
				clearable
				onchange={(value) => onchange({ field: 'artifact', artifactId: artifact.id, value })}
			/>
		</div>
	{/each}
	<!-- 被攻擊套用至整輪，與單一獸首的說法互斥 -->
	<div class="row whole-round">
		<span>{$t.notes.wholeRound}</span>
		<OptionPicker
			label={$t.notes.recordWholeRound(nickname)}
			options={attackedOption}
			value={note.claimedAttacked ? 'attacked' : null}
			{disabled}
			clearable
			onchange={(value) => onchange({ field: 'claimedAttacked', value: value !== null })}
		/>
	</div>
</div>

<style>
	.claim-picker {
		display: grid;
		gap: 6px 20px;
	}
	.row {
		display: grid;
		grid-template-columns: 36px minmax(0, 1fr) minmax(0, 13rem);
		align-items: center;
		gap: 8px;
	}
	.whole-round {
		grid-template-columns: minmax(0, 1fr) minmax(0, 13rem);
	}
	img {
		width: 36px;
		height: 36px;
		object-fit: cover;
		border-radius: 6px;
	}
	@media (min-width: 1024px) {
		.claim-picker {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
</style>
