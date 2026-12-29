<script lang="ts">
	import { useI18n } from '$lib/i18n';
	import type { NotificationType } from '$lib/stores/notifications';

	const t = useI18n();
	let { message, type, onClose }: { message: string; type: NotificationType; onClose: () => void } =
		$props();

	const ICONS = { success: '✓', info: 'i', warning: '!', error: '✕' };
</script>

<div class="notification-toast" data-type={type}>
	<span class="icon" aria-hidden="true">{ICONS[type]}</span>
	<p class="toast-message">{message}</p>
	<button type="button" aria-label={$t.common.close} onclick={onClose}>×</button>
</div>

<style>
	.notification-toast {
		--accent: #dec18a;
		display: flex;
		align-items: center;
		gap: 0.75rem;
		padding-left: 0.875rem;
		border: 1px solid var(--panel-border);
		border-radius: 0.875rem;
		background: var(--panel-bg);
		color: #fff;
		box-shadow: 0 8px 24px #0009;
		pointer-events: auto;
	}
	[data-type='success'] {
		--accent: var(--claim-genuine);
	}
	[data-type='error'] {
		--accent: var(--claim-fake);
	}
	.icon {
		display: grid;
		flex: none;
		place-items: center;
		width: 1.5rem;
		height: 1.5rem;
		border: 1.5px solid var(--accent);
		border-radius: 50%;
		color: var(--accent);
		font-size: 0.875rem;
		font-weight: 700;
		line-height: 1;
	}
	.toast-message {
		flex: 1;
		min-width: 0;
		margin: 0;
		padding-block: 0.75rem;
		font-size: 1rem;
		line-height: 1.4;
		overflow-wrap: anywhere;
	}
	button {
		flex: none;
		width: 2.75rem;
		height: 2.75rem;
		border: 0;
		background: none;
		color: #c8c1b4;
		font-size: 1.375rem;
		cursor: pointer;
	}
</style>
