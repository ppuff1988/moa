<script lang="ts">
	import { page } from '$app/state';
	import { useI18n } from '$lib/i18n';
	import { resolveText } from '$lib/i18n/display-text';

	const t = useI18n();
</script>

<main id="leaderboard-content">
	<p class="eyebrow">{$t.leaderboard.errorEyebrow} · {page.status}</p>
	<h1>{page.status === 503 ? $t.leaderboard.unavailable : $t.leaderboard.notFound}</h1>
	<p>{page.error ? resolveText(page.error.message, $t) : ''}</p>
	<div>
		{#if page.status === 503}<a href={page.url.pathname + page.url.search} data-sveltekit-reload
				>{$t.leaderboard.reload}</a
			>{/if}<a href="/leaderboard">{$t.leaderboard.backToOverall}</a>
	</div>
</main>

<style>
	main {
		width: min(100% - 2.5rem, 50rem);
		margin-inline: auto;
		padding-block: 6rem;
		min-height: 65dvh;
	}
	h1 {
		color: hsl(var(--foreground));
		font-family: 'Noto Serif TC', 'Noto Serif CJK TC', serif;
		font-size: clamp(1.6rem, 4vw, 2.5rem);
		font-weight: 500;
	}
	p {
		color: #afa599;
		line-height: 1.8;
	}
	.eyebrow {
		color: hsl(var(--secondary));
		font-size: 0.75rem;
		letter-spacing: 0.15em;
	}
	div {
		display: flex;
		gap: 1.5rem;
		margin-top: 2rem;
	}
	a {
		color: hsl(var(--secondary));
		padding: 0.75rem 0;
	}
	a:focus-visible {
		outline: 2px solid hsl(var(--secondary));
		outline-offset: 4px;
	}
</style>
