<script lang="ts">
	import { useI18n } from '$lib/i18n';
	import Navigation from '$lib/components/ui/Navigation.svelte';
	import { onMount } from 'svelte';

	const t = useI18n();

	onMount(() => {
		// 滾動到頂部
		window.scrollTo(0, 0);
	});
</script>

<Navigation />

<div class="terms-container">
	<div class="terms-content">
		<h1>{$t.terms.title}</h1>

		<div class="last-updated">{$t.terms.lastUpdated}</div>

		<section>
			<h2>{$t.terms.accept.heading}</h2>
			<p>
				{$t.terms.accept.text}
			</p>
			<section>
				<h2>{$t.terms.service.heading}</h2>
				<p>
					{$t.terms.service.text}
				</p>
				<section>
					<h2>{$t.terms.account.heading}</h2>
					<p>
						{$t.terms.account.text}
					</p>
					<ul>
						<li>{$t.terms.account.rules.age}</li>
						<li>{$t.terms.account.rules.single}</li>
						<li>{$t.terms.account.rules.sharing}</li>
						<li>{$t.terms.account.rules.report}</li>
					</ul>
				</section>

				<section>
					<h2>{$t.terms.conduct.heading}</h2>
					<p>{$t.terms.conduct.text}</p>
					<ul>
						<li>{$t.terms.conduct.rules.content}</li>
						<li>{$t.terms.conduct.rules.impersonation}</li>
						<li>{$t.terms.conduct.rules.malware}</li>
						<li>{$t.terms.conduct.rules.interference}</li>
						<li>{$t.terms.conduct.rules.automation}</li>
						<li>{$t.terms.conduct.rules.harm}</li>
					</ul>
				</section>

				<section>
					<h2>{$t.terms.property.heading}</h2>
					<p>
						{$t.terms.property.text}
					</p>
					<section>
						<h2>{$t.terms.privacy.heading}</h2>
						<p>
							{$t.terms.privacy.text}
						</p>
					</section>

					<section>
						<h2>{$t.terms.disclaimer.heading}</h2>
						<p>
							{$t.terms.disclaimer.text}
						</p>
					</section>

					<section>
						<h2>{$t.terms.liability.heading}</h2>
						<p>
							{$t.terms.liability.text}
						</p>
						<section>
							<h2>{$t.terms.termination.heading}</h2>
							<p>
								{$t.terms.termination.text}
							</p>
						</section>

						<section>
							<h2>{$t.terms.changes.heading}</h2>
							<p>
								{$t.terms.changes.text}
							</p>
						</section>

						<section>
							<h2>{$t.terms.contact.heading}</h2>
							<p>
								{$t.terms.contact.text}<a href="mailto:support@moa.sportify.tw"
									>support@moa.sportify.tw</a
								>
							</p>
						</section>

						<div class="back-link">
							<a href="/auth/register">← {$t.terms.backToRegister}</a>
						</div>
					</section>
				</section>
			</section>
		</section>
	</div>
</div>

<style>
	.terms-container {
		position: relative;
		z-index: 1;
		min-height: 100vh;
		min-height: 100svh;
		padding: 6rem 1rem 4rem 1rem;
	}

	.terms-content {
		position: relative;
		z-index: 2;
		max-width: 800px;
		margin: 0 auto;
		background: hsl(var(--card));
		padding: 3rem;
		border-radius: calc(var(--radius) * 2);
		box-shadow: var(--shadow-antique);
	}

	h1 {
		color: hsl(var(--card-foreground));
		font-size: 2.5rem;
		font-weight: 700;
		margin-bottom: 0.5rem;
		text-align: center;
		text-shadow: 0 2px 4px hsl(var(--background) / 0.2);
	}

	.last-updated {
		text-align: center;
		color: hsl(var(--muted-foreground));
		font-size: 0.9rem;
		margin-bottom: 2rem;
		padding-bottom: 2rem;
		border-bottom: 2px solid hsl(var(--border));
	}

	section {
		margin-bottom: 2rem;
	}

	h2 {
		color: hsl(var(--card-foreground));
		font-size: 1.5rem;
		font-weight: 600;
		margin-bottom: 1rem;
		margin-top: 1.5rem;
	}

	p {
		color: hsl(var(--muted-foreground));
		line-height: 1.8;
		margin-bottom: 1rem;
		font-size: 1rem;
	}

	p a {
		color: hsl(var(--primary));
		text-decoration: none;
		font-weight: 500;
		transition: var(--transition-elegant);
	}

	p a:hover {
		color: hsl(var(--ring));
		text-decoration: underline;
	}

	ul {
		color: hsl(var(--muted-foreground));
		line-height: 1.8;
		list-style: disc;
		margin-left: 1.5rem;
		margin-bottom: 1rem;
		padding-left: 1.5rem;
	}

	li {
		margin-bottom: 0.5rem;
	}

	.back-link {
		margin-top: 3rem;
		margin-bottom: 2rem;
		padding-top: 2rem;
		border-top: 2px solid hsl(var(--border));
		text-align: center;
	}

	.back-link a {
		color: hsl(var(--primary));
		text-decoration: none;
		font-size: 1rem;
		font-weight: 500;
		transition: var(--transition-elegant);
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
	}

	.back-link a:hover {
		color: hsl(var(--ring));
		text-decoration: underline;
	}

	@media (max-width: 768px) {
		.terms-content {
			padding: 2rem 1.5rem;
		}

		h1 {
			font-size: 2rem;
		}

		h2 {
			font-size: 1.3rem;
		}
	}
</style>
