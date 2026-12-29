<script lang="ts">
	import { latestUpdate, seenUpdateCookie } from '$lib/content/updates';
	import { useI18n } from '$lib/i18n';

	const t = useI18n();

	let dismissed = $state(false);

	function dismiss() {
		dismissed = true;
		document.cookie = seenUpdateCookie(location.protocol === 'https:');
	}
</script>

{#if !dismissed}
	<aside class="update-notice" aria-label={$t.updates.title}>
		<div class="content">
			<p class="label">{$t.updates.title} <span>v{latestUpdate.version}</span></p>
			<p class="summary">{latestUpdate.items[$t.locale][0]}</p>
			<a href="/updates">{$t.updates.viewAll} <span aria-hidden="true">→</span></a>
		</div>
		<button type="button" aria-label={$t.updates.dismiss} onclick={dismiss}>
			<span aria-hidden="true">×</span>
		</button>
	</aside>
{/if}

<style>
	.update-notice {
		display: flex;
		align-items: flex-start;
		box-sizing: border-box;
		width: 100%;
		max-width: 34rem;
		margin: 0 auto 2rem;
		padding: 0.875rem 0.375rem 0.25rem 1.125rem;
		border: 1px solid hsl(var(--secondary) / 0.4);
		border-radius: 0.5rem;
		background: hsl(var(--background) / 0.7);
		text-align: left;
	}

	.content {
		flex: 1;
		min-width: 0;
	}

	.label {
		margin: 0 0 0.25rem;
		color: hsl(var(--secondary));
		font-size: 0.875rem;
		font-weight: 600;
	}

	.label span {
		margin-left: 0.25rem;
		font-weight: 400;
	}

	.summary {
		margin: 0;
		color: hsl(var(--foreground));
		font-size: 0.9375rem;
		line-height: 1.6;
		text-wrap: balance;
	}

	a {
		display: inline-flex;
		align-items: center;
		gap: 0.375rem;
		min-height: 44px;
		color: hsl(var(--secondary));
		font-size: 0.9375rem;
	}

	a:hover {
		text-decoration: underline;
	}

	button {
		flex: none;
		width: 44px;
		height: 44px;
		margin-top: -0.625rem;
		border: 0;
		border-radius: 0.25rem;
		background: none;
		color: hsl(var(--foreground) / 0.75);
		font-size: 1.5rem;
		line-height: 1;
		cursor: pointer;
	}

	button:hover {
		color: hsl(var(--foreground));
	}

	a:focus-visible,
	button:focus-visible {
		outline: 2px solid hsl(var(--secondary));
		outline-offset: -2px;
	}
</style>
