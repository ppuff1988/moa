<script lang="ts">
	import type { Snippet } from 'svelte';
	import { useI18n } from '$lib/i18n';

	const t = useI18n();
	/** 一項技能的外框：名稱、說明與使用狀態；操作內容由外層提供 */
	let {
		title,
		description,
		used,
		available,
		children,
		result
	}: {
		title: string;
		description: string;
		/** 本輪已使用過 */
		used: boolean;
		/** 仍可使用 */
		available: boolean;
		children: Snippet;
		/** 用完後顯示的結果；沒有提供時只說明已使用 */
		result?: Snippet;
	} = $props();
</script>

<section class="skill-card">
	<header>
		<h3 class="skill-title">{title}</h3>
		{#if used}
			<span class="skill-status completed">{$t.skill.completed}</span>
		{:else if available}
			<span class="skill-status active">{$t.skill.available}</span>
		{/if}
	</header>
	<p class="skill-desc">{description}</p>
	{#if available}
		{@render children()}
	{:else if result}
		{@render result()}
	{:else}
		<p>{$t.skill.usedThisRound}</p>
	{/if}
</section>

<style>
	.skill-card {
		display: grid;
		gap: 10px;
		padding: 12px;
		border: 1px solid #79633c99;
		border-radius: 10px;
		background: #ffffff06;
	}
	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}
	h3,
	p {
		margin: 0;
	}
	h3 {
		font-size: 1.125rem;
		font-weight: 700;
	}
	p {
		color: #c8c1b4;
		font-size: 0.875rem;
		line-height: 1.6;
	}
	.skill-status {
		flex: none;
		padding: 2px 8px;
		border-radius: 6px;
		background: #ffffff14;
		color: #c8c1b4;
		font-size: 0.8125rem;
		font-weight: 600;
	}
	.active {
		background: #c6a66430;
		color: #e4cf9e;
	}
</style>
