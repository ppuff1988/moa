<script lang="ts">
	import { onMount } from 'svelte';
	import ConfirmModal from '$lib/components/ui/ConfirmModal.svelte';
	import { useI18n } from '$lib/i18n';
	import { addNotification } from '$lib/stores/notifications';
	import { createLatestRequestTracker } from '$lib/utils/latestRequest';
	import type { Messages } from '$lib/i18n/messages/zh-TW';

	const t = useI18n();
	/**
	 * 公開局有人跑掉時的「結束這局」。只在可以使用時顯示，不跳提示也不移動焦點。
	 * 確認視窗開啟後，即使按鈕消失也不會被關掉。
	 */
	let { roomName, onended }: { roomName: string; onended: () => void } = $props();

	const POLL_INTERVAL = 5000;
	let canEnd = $state(false);
	let confirming = $state(false);
	let ending = $state(false);
	const requests = createLatestRequestTracker();

	/** 重新確認資格；連線恢復時由遊戲頁呼叫 */
	export async function refresh() {
		if (document.visibilityState !== 'visible') return;
		const request = requests.start();
		try {
			const response = await fetch(`/api/room/${encodeURIComponent(roomName)}`, {
				credentials: 'include'
			});
			if (!response.ok) return;
			const data = await response.json();
			if (requests.isLatest(request)) canEnd = data.canEndGame === true;
		} catch {
			// 斷線時保留目前狀態，下一次輪詢再確認
		}
	}

	onMount(() => {
		void refresh();
		const timer = setInterval(refresh, POLL_INTERVAL);
		document.addEventListener('visibilitychange', refresh);
		return () => {
			clearInterval(timer);
			document.removeEventListener('visibilitychange', refresh);
			requests.invalidate();
		};
	});

	async function endGame() {
		if (ending) return;
		ending = true;
		try {
			const response = await fetch(`/api/room/${encodeURIComponent(roomName)}/end`, {
				method: 'POST',
				credentials: 'include'
			});
			const data = await response.json();
			if (response.ok || data.code === 'GAME_ENDED') {
				onended();
				return;
			}
			confirming = false;
			addNotification(
				data.message || ((m: Messages) => m.endGame.failed),
				data.code === 'END_NOT_ALLOWED' ? 'info' : 'error'
			);
			void refresh();
		} catch {
			addNotification((m) => m.common.networkError, 'error');
		} finally {
			ending = false;
		}
	}
</script>

{#if canEnd}
	<div class="end-game">
		<button type="button" class="btn-quiet" onclick={() => (confirming = true)}>
			{$t.endGame.action}
		</button>
	</div>
{/if}

<ConfirmModal
	danger
	isOpen={confirming}
	title={$t.endGame.confirmTitle}
	message={$t.endGame.confirmMessage}
	confirmText={$t.endGame.action}
	cancelText={$t.endGame.keepWaiting}
	isProcessing={ending}
	onConfirm={endGame}
	onCancel={() => (confirming = false)}
/>

<style>
	.end-game {
		display: flex;
		justify-content: flex-end;
		margin-bottom: 1rem;
	}
	.end-game button {
		padding-inline: 1.125rem;
		border-color: var(--claim-fake);
		color: var(--claim-fake);
	}
</style>
