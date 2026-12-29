<script lang="ts">
	import { useI18n } from '$lib/i18n';

	const t = useI18n();
	let {
		updating,
		onUpdate,
		onLater
	}: { updating: boolean; onUpdate: () => void; onLater: () => void } = $props();
</script>

<section class="update-prompt" role="status">
	<div>
		<h2>{$t.pwa.updateAvailableTitle}</h2>
		<p>{$t.pwa.updateAvailableDescription}</p>
	</div>
	<div class="actions">
		<button type="button" class="btn-quiet" disabled={updating} onclick={onLater}>
			{$t.pwa.later}
		</button>
		<button type="button" class="btn-gold" disabled={updating} onclick={onUpdate}>
			{updating ? $t.pwa.updating : $t.pwa.update}
		</button>
	</div>
</section>

<style>
	.update-prompt {
		position: fixed;
		inset: auto 0.75rem calc(env(safe-area-inset-bottom) + 0.75rem);
		z-index: 50;
		display: grid;
		gap: 0.875rem;
		width: min(26rem, 100% - 1.5rem);
		margin-inline: auto;
		padding: 1rem;
		border: 1px solid var(--panel-border);
		border-radius: 0.875rem;
		background: var(--panel-bg);
		color: #fff;
		box-shadow: 0 8px 24px #0009;
	}
	h2 {
		margin: 0;
		color: #dec18a;
		font-size: 1.125rem;
		font-weight: 700;
	}
	p {
		margin: 0.25rem 0 0;
		color: #c8c1b4;
		font-size: 1rem;
		line-height: 1.4;
	}
	.actions {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 0.75rem;
	}
	.actions button {
		min-height: 2.75rem;
	}
</style>
