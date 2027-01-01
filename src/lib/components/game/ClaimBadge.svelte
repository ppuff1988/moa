<script lang="ts">
	import { useI18n } from '$lib/i18n';
	import type { ArtifactClaim } from '$lib/types/discussion';
	import ClaimIcon from './ClaimIcon.svelte';

	const t = useI18n();
	/** 鑑定結果與玩家說法共用的標籤，各處的文字、顏色與大小都由此決定 */
	let {
		claim,
		wholeRound = false,
		prominent = false
	}: {
		claim: ArtifactClaim | 'attacked';
		/** 玩家對整輪的說法，加上圖示與單一獸首的結果區分 */
		wholeRound?: boolean;
		/** 公布真偽等畫面主角使用：放大並改為實心底色 */
		prominent?: boolean;
	} = $props();
</script>

<span class="claim-badge {claim}" class:prominent
	>{#if wholeRound && (claim === 'attacked' || claim === 'unable')}<ClaimIcon {claim} />
	{/if}{claim === 'attacked' ? $t.discussion.attacked : $t.discussion.claims[claim]}</span
>

<style>
	.claim-badge {
		display: inline-block;
		padding: 2px 6px;
		border-radius: 6px;
		font-size: var(--claim-size, 0.75rem);
		font-weight: 600;
		line-height: 1.4;
		text-align: center;
	}
	.claim-badge > :global(svg) {
		margin-right: 2px;
		vertical-align: -0.2em;
	}
	.genuine {
		color: var(--claim-genuine);
		background: var(--claim-genuine-bg);
	}
	.fake {
		color: var(--claim-fake);
		background: var(--claim-fake-bg);
	}
	.unable,
	.attacked {
		padding-inline: 3px;
		color: var(--claim-unable);
		background: var(--claim-unable-bg);
	}
	.prominent {
		padding: 1px 14px;
		color: #fff;
		font-size: 1.375rem;
		font-weight: 800;
		line-height: 1.35;
	}
	.prominent.genuine {
		background: #2f7a4d;
	}
	.prominent.fake {
		background: #b03a2e;
	}
	/* 英文結果較長 */
	.claim-badge:not(.prominent):lang(en) {
		padding-inline: 3px;
		font-size: var(--claim-size, 0.6875rem);
	}
</style>
