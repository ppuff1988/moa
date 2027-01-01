<script lang="ts">
	import { browser } from '$app/environment';
	import { page } from '$app/state';
	import GTM from '$lib/components/GTM.svelte';
	import NotificationManager from '$lib/components/notification/NotificationManager.svelte';
	import PWAPrompt from '$lib/components/PWAPrompt.svelte';
	import { SITE_NAME, SITE_URL, SOCIAL_IMAGE, websiteSchema } from '$lib/content/site';
	import { getMessages, provideLocale } from '$lib/i18n';
	import { resolveText } from '$lib/i18n/display-text';
	import { localeCookie, OPEN_GRAPH_LOCALES, parseLocale, type Locale } from '$lib/i18n/locale';
	import { hasUrlSecret } from '$lib/utils/url-secret';
	import type { Snippet } from 'svelte';
	import '../app.css';
	import type { LayoutData } from './$types';

	let { children, data }: { children: Snippet; data: LayoutData } = $props();

	// 只看開啟網頁時的網址：分析工具載入後，站內換頁與上一頁也會回報網址，
	// 所以從含密鑰的網址開始瀏覽時，換頁後也不載入，直到下次重新載入網頁。
	const analyticsAllowed = !hasUrlSecret(page.url);

	// 使用者在這個頁面選擇的語言；直接更新文字，不重新載入資料，也不影響 Socket 連線
	let selectedLocale = $state<Locale | null>(null);

	// 瀏覽器端載入失敗而顯示錯誤頁時，data 可能沒有 locale
	let locale = $derived(selectedLocale ?? parseLocale(data?.locale));

	provideLocale(
		() => locale,
		(next) => {
			selectedLocale = next;
			document.cookie = localeCookie(next, location.protocol === 'https:');
		}
	);

	$effect(() => {
		document.documentElement.lang = locale;
	});

	const INDEXABLE_PATHS = new Set(['/', '/updates', '/terms', '/leaderboard']);
	const INDEXABLE_ROLE_PATH = /^\/leaderboard\/roles\/[1-9]\d*$/;

	let messages = $derived(getMessages(locale));
	let title = $derived(resolveText(page.data.title || messages.home.pageTitle, messages));
	let description = $derived(
		resolveText(page.data.description || messages.home.description, messages)
	);
	let canonicalUrl = $derived(new URL(page.url.pathname, `${SITE_URL}/`).toString());
	let robots = $derived(
		page.status === 200 &&
			(INDEXABLE_PATHS.has(page.url.pathname) || INDEXABLE_ROLE_PATH.test(page.url.pathname))
			? 'index, follow, max-image-preview:large'
			: 'noindex, nofollow'
	);
</script>

<svelte:head>
	<title>{title}</title>
	<meta name="description" content={description} />
	<meta name="application-name" content={SITE_NAME} />
	<meta name="robots" content={robots} />
	<link rel="canonical" href={canonicalUrl} />

	<!-- Open Graph / Facebook -->
	<meta property="og:type" content="website" />
	<meta property="og:locale" content={OPEN_GRAPH_LOCALES[locale]} />
	<meta property="og:title" content={title} />
	<meta property="og:description" content={description} />
	<meta property="og:url" content={canonicalUrl} />
	<meta property="og:site_name" content={SITE_NAME} />
	<meta property="og:image" content={SOCIAL_IMAGE.url} />
	<meta property="og:image:type" content="image/jpeg" />
	<meta property="og:image:width" content={String(SOCIAL_IMAGE.width)} />
	<meta property="og:image:height" content={String(SOCIAL_IMAGE.height)} />
	<meta property="og:image:alt" content={SOCIAL_IMAGE.alt} />

	<!-- Twitter -->
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content={title} />
	<meta name="twitter:description" content={description} />
	<meta name="twitter:image" content={SOCIAL_IMAGE.url} />
	<meta name="twitter:image:alt" content={SOCIAL_IMAGE.alt} />

	{#if page.url.pathname === '/' && page.status === 200}
		<svelte:element this={'script'} type="application/ld+json"
			>{JSON.stringify(websiteSchema)}</svelte:element
		>
	{/if}
</svelte:head>

<GTM gtmId={analyticsAllowed ? data?.gtmId || '' : ''} />

<div class="layout">
	<div class="background-blur"></div>
	{@render children?.()}
</div>

<NotificationManager />

{#if browser}
	<PWAPrompt />
{/if}

<style>
	:global(html) {
		margin: 0;
		padding: 0;
		width: 100%;
		height: 100%;
		box-sizing: border-box;
		overflow-x: hidden;
	}

	:global(body) {
		margin: 0;
		padding: 0;
		width: 100%;
		min-height: 100vh;
		min-height: 100svh;
		box-sizing: border-box;
		overflow-x: hidden;
		overflow-x: clip;
		position: relative;
	}

	.layout {
		background-color: hsl(var(--background));
		position: relative;
		min-height: 100vh;
		min-height: 100svh;
		width: 100%;
		overflow-x: hidden;
		overflow-x: clip;
	}

	.background-blur {
		position: fixed;
		top: 0;
		left: 0;
		width: 100%;
		height: 100%;
		background-image: url('/background.jpg');
		background-size: cover;
		background-position: center;
		background-repeat: no-repeat;
		filter: blur(12px) brightness(0.7);
		z-index: 0;
		pointer-events: none;
	}
</style>
