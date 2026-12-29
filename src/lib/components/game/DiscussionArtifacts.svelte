<script lang="ts">
	import { useI18n } from '$lib/i18n';
	import type { DiscussionData } from '$lib/types/discussion';
	import ClaimBadge from './ClaimBadge.svelte';
	import { zodiacImage } from '$lib/utils/discussion';

	const t = useI18n();
	let { artifacts, myClaims }: Pick<DiscussionData, 'artifacts' | 'myClaims'> = $props();
</script>

<section class="round-artifacts" aria-label={$t.discussion.roundArtifactsLabel}>
	<header>
		<h3>{$t.discussion.roundArtifactsLabel}</h3>
	</header>
	<ul>
		{#each artifacts as artifact (artifact.id)}
			{@const claim = myClaims[artifact.id]}
			{@const result = claim ? $t.discussion.claims[claim] : $t.discussion.notIdentified}
			<li
				aria-label={$t.discussion.artifactResult($t.common.artifactName(artifact.animal), result)}
			>
				<div class="animal">
					<img src={zodiacImage(artifact.animal)} alt="" /><span
						>{$t.names.animal(artifact.animal)}<span class="suffix"
							>{$t.discussion.artifactSuffix}</span
						></span
					>
				</div>
				<span class="result"
					>{#if claim}<ClaimBadge {claim} />{:else}{result}{/if}</span
				>
			</li>
		{/each}
	</ul>
</section>

<style>
	.round-artifacts {
		background: #24221ed9;
		border: 1px solid #79633c99;
		border-radius: 12px;
		backdrop-filter: blur(10px);
		padding: 12px;
		min-width: 0;
	}
	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		margin-bottom: 8px;
	}
	h3 {
		margin: 0;
		font-size: 0.875rem;
		font-weight: 600;
	}
	ul {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 6px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li {
		display: grid;
		justify-items: center;
		gap: 6px;
		min-width: 0;
	}
	.animal {
		display: flex;
		gap: 4px;
		align-items: center;
		font-size: 0.875rem;
	}
	.suffix {
		display: none;
	}
	img {
		width: 30px;
		height: 30px;
		border-radius: 5px;
		object-fit: cover;
	}
	.result {
		font-size: 0.75rem;
		line-height: 1.5;
		color: #c8c1b499;
		white-space: nowrap;
	}
	/* 手機：圖片在左，名稱與鑑定結果上下排列，整塊只佔一行 */
	@media (max-width: 1023px) {
		.round-artifacts {
			padding: 8px;
		}
		header {
			margin-bottom: 4px;
		}
		li {
			grid-template-columns: 30px minmax(0, 1fr);
			justify-items: start;
			gap: 0 6px;
		}
		.animal {
			display: contents;
		}
		img {
			grid-row: 1 / span 2;
		}
		/* 英文結果較長，改回圖片在上 */
		li:lang(en) {
			grid-template-columns: minmax(0, 1fr);
			justify-items: center;
		}
		.animal:lang(en) {
			display: flex;
		}
	}
	@media (min-width: 1024px) {
		.round-artifacts {
			padding: 16px;
		}
		header {
			margin-bottom: 18px;
		}
		h3 {
			font-size: 1rem;
		}
		ul {
			gap: 0;
		}
		li {
			gap: 10px;
			padding: 0 4px;
		}
		li + li {
			border-left: 1px solid #79633c40;
		}
		.animal {
			flex-direction: column;
			gap: 8px;
			font-size: 0.9375rem;
		}
		.suffix {
			display: inline;
		}
		img {
			width: 48px;
			height: 48px;
			border-radius: 8px;
		}
		.result {
			font-size: 0.8125rem;
		}
	}

	/* 英文名稱與結果較長：名稱移到圖片下方，結果可換行 */
	.animal:lang(en) {
		flex-direction: column;
	}
	.result:lang(en) {
		white-space: normal;
		text-align: center;
	}
</style>
