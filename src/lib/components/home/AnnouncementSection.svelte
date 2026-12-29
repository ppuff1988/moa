<script lang="ts">
	import { formatUpdateDate, updates } from '$lib/content/updates';
	import { useI18n } from '$lib/i18n';

	const t = useI18n();

	const recentUpdates = updates.slice(0, 3);
</script>

<!-- 固定顯示在首頁的公告區；內容與「更新公告」頁相同，只列出最近幾則的重點 -->
<section id="announcements" class="announcements" aria-labelledby="announcements-title">
	<header>
		<h2 id="announcements-title">{$t.updates.sectionTitle}</h2>
		<a href="/updates">{$t.updates.viewAllAnnouncements} <span aria-hidden="true">→</span></a>
	</header>
	<ul>
		{#each recentUpdates as update (update.version)}
			<li>
				<p class="meta">
					<time datetime={update.date}>{formatUpdateDate(update.date, $t.locale)}</time>
					<span>v{update.version}</span>
				</p>
				<p class="summary">{update.items[$t.locale][0]}</p>
			</li>
		{/each}
	</ul>
</section>

<style>
	.announcements {
		box-sizing: border-box;
		width: 100%;
		max-width: 42rem;
		margin: 2rem auto;
		padding: 0.75rem 1.25rem;
		border: 1px solid hsl(var(--secondary) / 0.4);
		border-radius: 0.5rem;
		background: hsl(var(--background) / 0.7);
		text-align: left;
		scroll-margin-top: 6rem;
	}

	header {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0 1rem;
	}

	h2 {
		margin: 0;
		color: hsl(var(--secondary));
		font-size: 1.125rem;
		font-weight: 600;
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

	a:focus-visible {
		outline: 2px solid hsl(var(--secondary));
		outline-offset: 2px;
	}

	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	li {
		padding: 0.75rem 0;
		border-top: 1px solid hsl(var(--secondary) / 0.2);
	}

	.meta {
		display: flex;
		gap: 0.75rem;
		margin: 0 0 0.25rem;
		color: hsl(var(--foreground) / 0.7);
		font-size: 0.8125rem;
	}

	.summary {
		margin: 0;
		color: hsl(var(--foreground));
		font-size: 0.9375rem;
		line-height: 1.6;
		overflow-wrap: anywhere;
		text-wrap: pretty;
	}
</style>
