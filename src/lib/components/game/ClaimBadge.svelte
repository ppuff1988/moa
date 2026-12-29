<script lang="ts">
	import { useI18n } from '$lib/i18n';
	import type { ArtifactClaim } from '$lib/types/discussion';

	const t = useI18n();
	/** 鑑定結果與玩家說法共用的標籤，各處的文字、顏色與大小都由此決定 */
	let { claim }: { claim: ArtifactClaim | 'attacked' } = $props();
</script>

<span class="claim-badge {claim}"
	>{claim === 'attacked' ? $t.discussion.attackedUnable : $t.discussion.claims[claim]}</span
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
	/* 英文結果較長 */
	.claim-badge:lang(en) {
		padding-inline: 3px;
		font-size: var(--claim-size, 0.6875rem);
	}
</style>
