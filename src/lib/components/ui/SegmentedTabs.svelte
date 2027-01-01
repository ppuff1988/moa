<script lang="ts" generics="T extends string">
	/** 切換同一個視窗內的主要內容；只回報選了哪一頁 */
	let {
		label,
		tabs,
		value,
		onchange
	}: {
		/** 給螢幕閱讀器的群組名稱 */
		label: string;
		tabs: ReadonlyArray<{ value: T; label: string }>;
		value: T;
		onchange: (value: T) => void;
	} = $props();
</script>

<div class="tabs" role="group" aria-label={label}>
	{#each tabs as tab (tab.value)}
		<button type="button" aria-pressed={tab.value === value} onclick={() => onchange(tab.value)}
			>{tab.label}</button
		>
	{/each}
</div>

<style>
	.tabs {
		display: flex;
		gap: 4px;
		padding: 4px;
		border: 1px solid #79633c80;
		border-radius: 11px;
		background: #00000038;
	}
	button {
		flex: 1;
		min-height: 44px;
		padding: 4px 8px;
		border: 0;
		border-radius: 8px;
		background: transparent;
		color: #f5efe6;
		font: inherit;
		font-size: 0.9375rem;
		cursor: pointer;
	}
	button[aria-pressed='true'] {
		background: #dec18a;
		color: #1a1a1a;
		font-weight: 700;
	}
	button:focus-visible {
		outline: 2px solid #dec18a;
		outline-offset: 3px;
	}
</style>
