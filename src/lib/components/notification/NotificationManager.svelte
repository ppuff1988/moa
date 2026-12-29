<script lang="ts">
	import { useI18n } from '$lib/i18n';
	import { resolveText } from '$lib/i18n/display-text';
	import { notifications, removeNotification } from '$lib/stores/notifications';
	import { prefersReducedMotion } from 'svelte/motion';
	import { fly } from 'svelte/transition';
	import NotificationToast from './NotificationToast.svelte';

	const t = useI18n();
	const motion = $derived({ y: -12, duration: prefersReducedMotion.current ? 0 : 180 });
</script>

<div class="notifications" aria-live="polite">
	{#each $notifications as notification (notification.id)}
		<div in:fly={motion}>
			<NotificationToast
				message={resolveText(notification.message, $t)}
				type={notification.type}
				onClose={() => removeNotification(notification.id)}
			/>
		</div>
	{/each}
</div>

<style>
	/* 固定在上方，避免蓋住畫面底部的主要按鈕；高於投票確認等全螢幕視窗 */
	.notifications {
		position: fixed;
		inset: calc(env(safe-area-inset-top) + 0.75rem) 0.75rem auto;
		z-index: 10001;
		display: grid;
		gap: 0.5rem;
		width: min(26rem, 100% - 1.5rem);
		margin-inline: auto;
		pointer-events: none;
	}
</style>
