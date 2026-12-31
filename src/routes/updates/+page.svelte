<script lang="ts">
	import { onMount } from 'svelte';
	import Navigation from '$lib/components/ui/Navigation.svelte';
	import { formatUpdateDate, seenUpdateCookie, updates } from '$lib/content/updates';
	import { useI18n } from '$lib/i18n';

	const t = useI18n();

	onMount(() => {
		window.scrollTo(0, 0);
		// 已經看到完整內容，首頁不需要再提示
		document.cookie = seenUpdateCookie(location.protocol === 'https:');
	});
</script>

<Navigation />

<main class="updates-page">
	<h1>{$t.updates.title}</h1>
	<p class="intro">{$t.updates.intro}</p>

	{#each updates as update (update.version)}
		<article aria-labelledby={`update-${update.version}`}>
			<header>
				<h2 id={`update-${update.version}`}>v{update.version}</h2>
				<time datetime={update.date}>{formatUpdateDate(update.date, $t.locale)}</time>
			</header>
			<ul>
				{#each update.items[$t.locale] as item (item)}
					<li>{item}</li>
				{/each}
			</ul>
		</article>
	{/each}

	<a class="back-link" href="/"><span aria-hidden="true">←</span> {$t.common.backToHome}</a>
</main>

<style>
	.updates-page {
		position: relative;
		z-index: 1;
		box-sizing: border-box;
		max-width: 720px;
		min-height: 100vh;
		min-height: 100svh;
		margin: 0 auto;
		padding: 7rem 1.25rem 4rem;
	}

	h1 {
		margin: 0;
		color: hsl(var(--foreground));
		font-size: 2.25rem;
		font-weight: 500;
		letter-spacing: 0.08em;
	}

	.intro {
		margin: 0.75rem 0 2.5rem;
		color: hsl(var(--foreground) / 0.72);
		line-height: 1.7;
	}

	article {
		padding: 1.75rem 0;
		border-top: 1px solid hsl(var(--secondary) / 0.3);
	}

	article header {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.25rem 1rem;
		margin-bottom: 0.875rem;
	}

	h2 {
		margin: 0;
		color: hsl(var(--secondary));
		font-size: 1.375rem;
		font-weight: 600;
	}

	time {
		color: hsl(var(--foreground) / 0.65);
		font-size: 0.9375rem;
	}

	ul {
		margin: 0;
		padding-left: 1.25rem;
		color: hsl(var(--foreground) / 0.9);
		line-height: 1.8;
		list-style: disc;
	}

	li + li {
		margin-top: 0.375rem;
	}

	li::marker {
		color: hsl(var(--secondary));
	}

	.back-link {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		min-height: 44px;
		margin-top: 1rem;
		color: hsl(var(--secondary));
	}

	.back-link:hover {
		text-decoration: underline;
	}

	.back-link:focus-visible {
		outline: 2px solid hsl(var(--secondary));
		outline-offset: 4px;
	}

	@media (max-width: 768px) {
		.updates-page {
			padding-top: 6rem;
		}

		h1 {
			font-size: 1.875rem;
		}
	}
</style>
