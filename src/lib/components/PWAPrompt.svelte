<script lang="ts">
	import { page } from '$app/state';
	import UpdatePrompt from '$lib/components/notification/UpdatePrompt.svelte';
	import { readSnoozedAt, saveSnoozedAt, shouldShowUpdatePrompt } from '$lib/utils/update-prompt';
	import { onMount } from 'svelte';

	/** 新版接手後會自動重新載入；其他分頁已先更新時不會觸發，改由這裡重新載入 */
	const RELOAD_FALLBACK_MS = 4000;

	let needRefresh = $state(false);
	let updating = $state(false);
	let snoozedAt = $state(readSnoozedAt());
	let updateServiceWorker: (() => Promise<void>) | undefined;

	const visible = $derived(
		needRefresh && shouldShowUpdatePrompt(page.url.pathname, snoozedAt, Date.now())
	);

	onMount(async () => {
		try {
			const { pwaInfo } = await import('virtual:pwa-info' as string);
			if (!pwaInfo) return;

			const { registerSW } = await import('virtual:pwa-register' as string);
			updateServiceWorker = registerSW({
				immediate: true,
				onNeedRefresh() {
					needRefresh = true;
				},
				onRegisterError(err: Error) {
					console.error('SW 註冊錯誤:', err);
				}
			});
		} catch {
			// 開發環境沒有 PWA 功能
		}
	});

	async function updateApp() {
		updating = true;
		setTimeout(() => location.reload(), RELOAD_FALLBACK_MS);
		await updateServiceWorker?.();
	}

	function later() {
		snoozedAt = Date.now();
		saveSnoozedAt(snoozedAt);
	}
</script>

{#if visible}
	<UpdatePrompt {updating} onUpdate={updateApp} onLater={later} />
{/if}
