<script lang="ts">
	/** 整輪說法的圖示，一定與文字並用：交叉的劍是被攻擊，劃掉的放大鏡是無法鑑定 */
	let { claim }: { claim: 'attacked' | 'unable' } = $props();
</script>

<svg viewBox="0 0 24 24" aria-hidden="true">
	{#if claim === 'attacked'}
		<path d="M4 4l11 11M20 4L9 15M13 17l4-4M7 13l4 4M16 16l4 4M8 16l-4 4" />
	{:else}
		<path d="M15.5 15.5L21 21M4 18L18 3" />
		<circle cx="10" cy="10" r="6.5" />
	{/if}
</svg>

<style>
	svg {
		/* 全站樣式把 svg 設為 block，這裡要和文字同一行 */
		display: inline-block;
		flex: none;
		width: 1.15em;
		height: 1.15em;
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
</style>
