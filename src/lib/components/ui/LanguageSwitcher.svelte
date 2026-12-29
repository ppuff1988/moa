<script lang="ts">
	import { onMount } from 'svelte';
	import { useI18n, useSetLocale } from '$lib/i18n';
	import { LOCALE_NAMES, LOCALE_SHORT_NAMES, LOCALES, parseLocale } from '$lib/i18n/locale';

	const t = useI18n();
	const setLocale = useSetLocale();

	// 頁面就緒前選擇不會生效，因此先停用
	let ready = $state(false);
	onMount(() => {
		ready = true;
	});
</script>

<!-- 使用原生選單：不會撐寬頁首，也不受對話框層級影響；瀏覽器支援時再套用網站樣式 -->
<label class="language-switcher">
	<svg
		viewBox="0 0 24 24"
		width="18"
		height="18"
		fill="none"
		stroke="currentColor"
		stroke-width="1.75"
		aria-hidden="true"
	>
		<circle cx="12" cy="12" r="9" />
		<path
			d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3Z"
		/>
	</svg>
	<span aria-hidden="true">{LOCALE_SHORT_NAMES[$t.locale]}</span>
	<select
		aria-label={$t.language.label}
		title={$t.language.current(LOCALE_NAMES[$t.locale])}
		value={$t.locale}
		disabled={!ready}
		onchange={(event) => setLocale(parseLocale(event.currentTarget.value))}
	>
		{#each LOCALES as locale (locale)}
			<option value={locale} lang={locale}>{LOCALE_NAMES[locale]}</option>
		{/each}
	</select>
</label>

<style>
	.language-switcher {
		position: relative;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.375rem;
		flex: 0 0 auto;
		min-width: 44px;
		/* 外框可由外層縮小，與旁邊的按鈕等高；可點範圍仍維持 44px */
		height: var(--switcher-height, 44px);
		padding: 0 0.625rem;
		border: 1px solid rgba(255, 255, 255, 0.25);
		border-radius: calc(var(--radius) * 0.75);
		background: rgba(255, 255, 255, 0.08);
		color: hsl(var(--foreground));
		font-size: 0.8125rem;
		font-weight: 600;
		line-height: 1;
		white-space: nowrap;
		transition: var(--transition-elegant);
	}

	.language-switcher:hover {
		background: rgba(255, 255, 255, 0.15);
		border-color: rgba(255, 255, 255, 0.4);
	}

	.language-switcher:has(select:focus-visible) {
		outline: 2px solid hsl(var(--secondary));
		outline-offset: 2px;
	}

	/* 透明的選單覆蓋整顆按鈕；字級至少 16px，避免 iOS 聚焦時放大頁面 */
	select {
		position: absolute;
		inset: 50% 0 auto;
		width: 100%;
		height: 44px;
		transform: translateY(-50%);
		margin: 0;
		padding: 0;
		border: 0;
		opacity: 0;
		font-size: 1rem;
		cursor: pointer;
	}

	option {
		color: hsl(var(--foreground));
		background: hsl(var(--background));
	}

	/* 不支援的瀏覽器維持系統選單 */
	@supports (appearance: base-select) {
		select,
		select::picker(select) {
			appearance: base-select;
		}

		select {
			opacity: 1;
			outline: none;
			background: transparent;
			color: transparent;
		}

		/* 全站輸入欄位的聚焦光暈不適用，鍵盤聚焦時由外層顯示外框 */
		select:focus {
			box-shadow: none;
		}

		select::picker-icon {
			display: none;
		}

		select::picker(select) {
			min-width: 10rem;
			margin-block: 0.5rem;
			padding: 0.375rem;
			border: 1px solid hsl(var(--secondary) / 0.35);
			border-radius: calc(var(--radius) * 0.75);
			background: hsl(var(--background));
			box-shadow: var(--shadow-elevated);
			color: hsl(var(--foreground));
		}

		option {
			display: flex;
			align-items: center;
			justify-content: space-between;
			gap: 1rem;
			min-height: 44px;
			padding: 0 0.875rem;
			border-radius: calc(var(--radius) * 0.5);
			background: transparent;
			font-size: 0.9375rem;
			font-weight: 500;
			cursor: pointer;
		}

		option:hover,
		option:focus-visible {
			outline: none;
			background: hsl(var(--secondary) / 0.16);
		}

		option:checked {
			color: hsl(var(--secondary));
			font-weight: 600;
		}

		option::checkmark {
			order: 1;
			content: '✓';
		}
	}
</style>
