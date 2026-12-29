<script lang="ts">
	export let title: string;
	export let subtitle: string;
</script>

<div class="title-section">
	<h1 class="main-title">{title}</h1>
	<p class="subtitle">{subtitle}</p>
	<div class="gradient-line"></div>
</div>

<style>
	.title-section {
		display: flex;
		flex-direction: column;
		align-items: center;
		text-align: center;
	}

	.main-title {
		color: hsl(var(--foreground));
		font-size: 4rem;
		font-weight: 400;
		margin: 0 0 1rem 0;
		text-shadow: 0 4px 8px hsl(var(--background) / 0.8);
		letter-spacing: 0.2em;
	}

	.subtitle {
		color: #c8c1b4;
		font-size: 1.2rem;
		margin: 0 0 1.25rem 0;
		line-height: 1.6;
		text-wrap: balance;
		max-width: 600px;
	}

	.gradient-line {
		width: 8rem;
		height: 4px;
		background: linear-gradient(to right, hsl(var(--primary)), hsl(var(--secondary)));
		margin: 0 auto 2.5rem;
		border-radius: 2px;
	}

	@media (max-width: 1024px) {
		.main-title {
			font-size: 3.5rem;
		}
	}

	@media (max-width: 768px) {
		.main-title {
			font-size: 2.8rem;
			letter-spacing: 0.1em;
			margin-bottom: 0.75rem;
		}

		.subtitle {
			font-size: 1rem;
		}

		.gradient-line {
			height: 3px;
			margin-bottom: 1.75rem;
		}
	}

	/* 英文較長，縮小字距並平均換行 */
	.main-title:lang(en) {
		letter-spacing: 0.02em;
		line-height: 1.25;
		text-wrap: balance;
	}

	@media (max-width: 768px) {
		.main-title:lang(en) {
			font-size: 2.4rem;
		}
	}
</style>
