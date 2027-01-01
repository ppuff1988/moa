<script lang="ts">
	export let title: string;
	export let subtitle: string;
</script>

<!-- 首頁主視覺：標題在左，龍首在右 -->
<div class="title-section">
	<img class="dragon" src="/home-dragon.webp" alt="" width="1000" height="892" />
	<h1 class="main-title">{title}</h1>
	<p class="subtitle">{subtitle}</p>
	<div class="gradient-line"></div>
</div>

<style>
	.title-section {
		position: relative;
		isolation: isolate;
		display: flex;
		flex-direction: column;
		justify-content: center;
		align-items: flex-start;
		box-sizing: border-box;
		width: 100%;
		max-width: 42rem;
		min-height: 20rem;
		margin-bottom: 1.5rem;
		text-align: left;
	}

	/* 四周淡出，讓照片融進頁面背景 */
	.dragon {
		position: absolute;
		top: -3rem;
		right: -5rem;
		z-index: -1;
		width: 32rem;
		height: auto;
		pointer-events: none;
		mask-image:
			linear-gradient(to right, transparent, #000 45%, #000 80%, transparent),
			linear-gradient(to bottom, transparent, #000 20%, #000 65%, transparent);
		mask-composite: intersect;
	}

	.main-title {
		color: hsl(var(--foreground));
		font-size: 4rem;
		font-weight: 400;
		margin: 0 0 1rem 0;
		text-shadow: 0 2px 12px hsl(var(--background));
		letter-spacing: 0.1em;
	}

	.subtitle {
		color: #c8c1b4;
		font-size: 1.2rem;
		margin: 0 0 1.25rem 0;
		line-height: 1.6;
		text-wrap: balance;
		text-shadow: 0 1px 8px hsl(var(--background));
		max-width: 22rem;
	}

	.gradient-line {
		width: 8rem;
		height: 4px;
		background: linear-gradient(to right, hsl(var(--primary)), hsl(var(--secondary)));
		border-radius: 2px;
	}

	@media (max-width: 768px) {
		.title-section {
			min-height: 13.5rem;
			margin-bottom: 1.25rem;
		}

		/* 手機貼齊畫面右上角，語言與使用者選單疊在照片上 */
		.dragon {
			top: -4.5rem;
			right: -1rem;
			width: min(82vw, 24rem);
			mask-image:
				linear-gradient(to right, transparent 5%, #000 65%),
				linear-gradient(to bottom, #000 65%, transparent);
		}

		.main-title {
			font-size: 2.5rem;
			letter-spacing: 0.04em;
			margin-bottom: 0.5rem;
		}

		.subtitle {
			font-size: 1rem;
			max-width: 11rem;
		}

		.gradient-line {
			height: 3px;
		}
	}

	/* 英文較長，縮小字距並平均換行 */
	.main-title:lang(en) {
		max-width: 60%;
		font-size: 3.25rem;
		letter-spacing: 0.02em;
		line-height: 1.2;
		text-wrap: balance;
	}

	@media (max-width: 768px) {
		.main-title:lang(en) {
			max-width: 12rem;
			font-size: 2rem;
		}
	}
</style>
