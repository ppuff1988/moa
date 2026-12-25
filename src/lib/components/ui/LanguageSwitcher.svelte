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

<!-- 使用原生選單：手機開啟系統選單，不會撐寬頁首，也不受對話框層級影響 -->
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
		min-height: 44px;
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

	.language-switcher:focus-within {
		outline: 2px solid hsl(var(--ring));
		outline-offset: 2px;
	}

	/* 透明的選單覆蓋整顆按鈕；字級至少 16px，避免 iOS 聚焦時放大頁面 */
	select {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		margin: 0;
		padding: 0;
		border: 0;
		opacity: 0;
		font-size: 1rem;
		cursor: pointer;
	}

	option {
		color: #1a1a1a;
		background: #ffffff;
	}
</style>
