<script lang="ts">
	import { useI18n } from '$lib/i18n';
	import type { DiscussionData, DiscussionNote, NoteChange } from '$lib/types/discussion';
	import { claimOptions, roundClaim, zodiacImage } from '$lib/utils/discussion';
	import OptionPicker from './OptionPicker.svelte';

	const t = useI18n();
	/** 記錄一位玩家的說法；點一次記錄，再點一次取消，不處理儲存 */
	let {
		nickname,
		note,
		artifacts,
		disabled = false,
		onchange
	}: {
		nickname: string;
		note: Pick<DiscussionNote, 'claimedAttacked' | 'claimedUnable' | 'artifactClaims'>;
		artifacts: DiscussionData['artifacts'];
		disabled?: boolean;
		onchange: (change: NoteChange) => void;
	} = $props();
	const options = $derived(
		claimOptions.map((claim) => ({ value: claim, label: $t.discussion.claims[claim], tone: claim }))
	);
	const roundOptions = $derived([
		{
			value: 'attacked',
			label: $t.discussion.attacked,
			tone: 'unable',
			icon: 'attacked'
		} as const,
		{
			value: 'unable',
			label: $t.discussion.claims.unable,
			tone: 'unable',
			icon: 'unable'
		} as const
	]);
	const round = $derived(roundClaim(note));

	function recordRound(value: 'attacked' | 'unable' | null) {
		if ((value ?? round) === 'attacked')
			onchange({ field: 'claimedAttacked', value: value !== null });
		else onchange({ field: 'claimedUnable', value: value !== null });
	}
</script>

<!-- 整輪的說法跨越所有獸首並排在右側，表示不指明是哪一個，也與真品／贗品互斥 -->
<div class="claim-picker">
	<div class="artifacts">
		{#each artifacts as artifact (artifact.id)}
			{@const claim = round ? undefined : note.artifactClaims[artifact.id]}
			<div class="artifact">
				<span class="name"
					><img src={zodiacImage(artifact.animal)} alt="" />{$t.names.animal(artifact.animal)}</span
				>
				<OptionPicker
					label={$t.notes.recordClaim(nickname, $t.common.artifactName(artifact.animal))}
					{options}
					value={claim === 'genuine' || claim === 'fake' ? claim : null}
					{disabled}
					clearable
					onchange={(value) => onchange({ field: 'artifact', artifactId: artifact.id, value })}
				/>
			</div>
		{/each}
	</div>
	<OptionPicker
		label={$t.notes.recordRound(nickname)}
		options={roundOptions}
		value={round}
		{disabled}
		clearable
		vertical
		onchange={recordRound}
	/>
</div>

<style>
	/* 連成一張表：外框由這裡畫，格線共用，按鈕不再各自有框 */
	.claim-picker {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 5.75rem;
		border: 1px solid #79633c;
		border-radius: 10px;
		overflow: hidden;
	}
	.artifact {
		display: grid;
		grid-template-columns: 4.25rem minmax(0, 1fr);
	}
	.artifact + .artifact {
		border-top: 1px solid #79633c;
	}
	.name {
		display: flex;
		align-items: center;
		gap: 6px;
		padding-left: 6px;
		font-size: 0.9375rem;
	}
	.claim-picker :global(.options button) {
		border-width: 0 0 0 1px;
		border-radius: 0;
		font-size: 0.875rem;
	}
	.claim-picker :global(.options.vertical button + button) {
		border-top-width: 1px;
	}
	/* 外框會裁掉超出的部分，聚焦框畫在按鈕內側 */
	.claim-picker :global(.options button:focus-visible) {
		outline-offset: -3px;
	}
	img {
		flex: none;
		width: 32px;
		height: 32px;
		object-fit: cover;
		border-radius: 6px;
	}
	/* 英文獸首名稱與結果較長，縮小圖片與右欄讓出寬度 */
	.claim-picker:lang(en) {
		grid-template-columns: minmax(0, 1fr) 4.75rem;
	}
	.artifact:lang(en) {
		grid-template-columns: 5.5rem minmax(0, 1fr);
	}
	img:lang(en) {
		width: 24px;
		height: 24px;
	}
	.name:lang(en) {
		font-size: 0.8125rem;
	}
	.claim-picker :global(.options button:lang(en)) {
		font-size: 0.75rem;
	}
</style>
