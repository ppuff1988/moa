<script lang="ts" module>
	export type OptionTone = 'genuine' | 'fake' | 'unable' | 'good' | 'bad' | 'quiet' | 'gold';
	export interface PickerOption<T> {
		value: T;
		label: string;
		/** 畫面文字不足以說明時，給螢幕閱讀器的名稱 */
		description?: string;
		/** 選取後的顏色 */
		tone: OptionTone;
		icon?: 'attacked' | 'unable';
		/** 這個選項下面還有細項時傳入是否已展開；選取後再點一次可開關 */
		expanded?: boolean;
	}
</script>

<script lang="ts" generics="T extends string">
	import ClaimIcon from './ClaimIcon.svelte';

	/** 並排的單選按鈕；只負責外觀與回報選擇，不知道選項代表什麼 */
	let {
		label,
		options,
		value,
		disabled = false,
		clearable = false,
		vertical = false,
		onchange,
		ontoggle
	}: {
		/** 給螢幕閱讀器的群組名稱 */
		label: string;
		options: readonly PickerOption<T>[];
		value: T | null;
		disabled?: boolean;
		/** 再點一次已選的項目會取消，並回報 null */
		clearable?: boolean;
		/** 上下排列並平分高度 */
		vertical?: boolean;
		onchange: (value: T | null) => void;
		/** 再點一次已選且有細項的選項 */
		ontoggle?: () => void;
	} = $props();

	function pick({ value: option, expanded }: PickerOption<T>) {
		if (option !== value) onchange(option);
		else if (expanded !== undefined) ontoggle?.();
		else if (clearable) onchange(null);
	}
</script>

<div class="options" class:vertical role="group" aria-label={label}>
	{#each options as option (option.value)}
		<button
			type="button"
			class={value === option.value ? `chosen ${option.tone}` : undefined}
			aria-label={option.description}
			aria-pressed={value === option.value}
			aria-expanded={option.expanded}
			{disabled}
			onclick={() => pick(option)}
			>{#if option.icon}<ClaimIcon claim={option.icon} />
			{/if}{option.label}{#if option.expanded !== undefined}<span
					class="caret"
					class:open={option.expanded}
					aria-hidden="true"
				></span>{/if}</button
		>
	{/each}
</div>

<style>
	.options {
		display: flex;
	}
	button {
		flex: 1 1 auto;
		min-width: 3rem;
		min-height: 44px;
		padding: 6px 4px;
		border: 1px solid #79633c;
		background: #ffffff06;
		color: #e6dfd1;
		font-size: 0.8125rem;
		cursor: pointer;
	}
	/* 英文選項較長 */
	button:lang(en) {
		padding-inline: 3px;
		font-size: 0.75rem;
	}
	button + button {
		border-left-width: 0;
	}
	button:first-child {
		border-top-left-radius: 8px;
		border-bottom-left-radius: 8px;
	}
	button:last-child {
		border-top-right-radius: 8px;
		border-bottom-right-radius: 8px;
	}
	/* 圖示在上、文字在下 */
	.vertical {
		flex-direction: column;
	}
	.vertical button {
		flex-basis: 0;
		display: grid;
		align-content: center;
		justify-items: center;
		gap: 4px;
	}
	.vertical button > :global(svg) {
		width: 1.5rem;
		height: 1.5rem;
	}
	.caret {
		display: inline-block;
		width: 6px;
		height: 6px;
		margin: 0 1px 3px 6px;
		border: solid currentColor;
		border-width: 0 1.5px 1.5px 0;
		transform: rotate(45deg);
	}
	.caret.open {
		margin-bottom: -1px;
		transform: rotate(225deg);
	}
	button:focus-visible {
		outline: 2px solid #dec18a;
		outline-offset: 3px;
		z-index: 1;
	}
	button:disabled {
		cursor: default;
		opacity: 0.65;
	}
	.chosen {
		font-weight: 700;
		box-shadow: inset 0 -3px 0 currentColor;
	}
	.genuine {
		color: var(--claim-genuine);
		background: var(--claim-genuine-bg);
	}
	.fake {
		color: var(--claim-fake);
		background: var(--claim-fake-bg);
	}
	.unable {
		color: var(--claim-unable);
		background: var(--claim-unable-bg);
	}
	.good {
		background: var(--camp-good-bg);
		color: var(--camp-good);
	}
	.bad {
		background: var(--camp-bad-bg);
		color: var(--camp-bad);
	}
	/* 一般設定，沒有好壞或真偽之分 */
	.gold {
		background: #dec18a;
		color: #1a1a1a;
		box-shadow: none;
	}
	/* 尚未判斷時保持低調，已判斷的才醒目 */
	.quiet {
		background: #3b3427;
		color: #dec18a;
		box-shadow: none;
	}
</style>
