<script lang="ts">
	import { useI18n } from '$lib/i18n';
	import type { Messages } from '$lib/i18n/messages/zh-TW';
	import { addNotification } from '$lib/stores/notifications';

	const t = useI18n();

	export let roomName: string;
	export let currentRound: number = 3;
	export let isHost: boolean = false;

	let isCalculating = false;

	const calculateSettlement = async () => {
		if (!isHost || currentRound !== 3) return;

		isCalculating = true;

		try {
			const response = await fetch(
				`/api/room/${encodeURIComponent(roomName)}/calculate-settlement`,
				{
					method: 'POST',
					credentials: 'include',
					headers: {
						'Content-Type': 'application/json'
					}
				}
			);

			if (response.ok) {
				const data = await response.json();

				// 只在遊戲結束時顯示通知，進入鑑人階段的通知由 Socket.IO 事件統一處理
				if (data.needIdentification) {
					// Socket.IO 會廣播 enter-identification-phase 事件，不需要重複通知
				} else {
					addNotification((m) => m.settlement.wins(data.winner), 'success', 5000);
				}
			} else {
				const error = await response.json();
				addNotification(error.message || ((m: Messages) => m.settlement.failed), 'error');
			}
		} catch (error) {
			console.error('結算錯誤:', error);
			addNotification((m) => m.settlement.networkError, 'error');
		} finally {
			isCalculating = false;
		}
	};
</script>

<button
	class="btn-gold settlement-btn"
	on:click={calculateSettlement}
	disabled={isCalculating || !isHost || currentRound !== 3}
>
	{#if isCalculating}
		<span class="spinner"></span>
		<span>{$t.settlement.calculating}</span>
	{:else}
		<span>{$t.settlement.calculate}</span>
		<span class="settlement-arrow">→</span>
	{/if}
</button>

<style>
	.spinner {
		width: 16px;
		height: 16px;
		border: 2px solid #ffffff4d;
		border-top-color: #fff;
		border-radius: 50%;
		animation: spin 0.8s linear infinite;
	}

	@keyframes spin {
		0% {
			transform: rotate(0deg);
		}
		100% {
			transform: rotate(360deg);
		}
	}
</style>
