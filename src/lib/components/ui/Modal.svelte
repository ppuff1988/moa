<script lang="ts">
	import { afterUpdate } from 'svelte';
	import { useI18n } from '$lib/i18n';

	const t = useI18n();

	export let isOpen = false;
	export let title = '';
	export let onClose: (() => void) | null = null;

	let dialog: HTMLDialogElement;

	function handleClose() {
		if (onClose) {
			onClose();
		} else {
			isOpen = false;
		}
	}

	function handleBackdropClick(event: MouseEvent) {
		if (event.target === event.currentTarget) {
			handleClose();
		}
	}

	// Escape：立即更新狀態，由 afterUpdate 關閉。等瀏覽器關閉後才通知的話，期間再次開啟會失效
	function handleCancel(event: Event) {
		event.preventDefault();
		handleClose();
	}

	// 瀏覽器仍可能不經 cancel 直接關閉（例如連續按 Escape），此時補上狀態
	function handleNativeClose() {
		if (isOpen && dialog && !dialog.open) handleClose();
	}

	// 原生 modal dialog 會移入焦點、讓背景無法操作，關閉後將焦點還給開啟它的按鈕。
	// 內容顯示後才開啟，焦點才找得到裡面的按鈕。
	afterUpdate(() => {
		// 更新後立即卸載時，元素已經不存在
		if (!dialog) return;
		if (isOpen && !dialog.open) dialog.showModal();
		if (!isOpen && dialog.open) dialog.close();
	});
</script>

<!-- 鍵盤以 Escape 或關閉按鈕關閉；點擊背景只是額外的滑鼠操作 -->
<dialog
	bind:this={dialog}
	class="modal-backdrop"
	aria-label={title}
	on:click={handleBackdropClick}
	on:cancel={handleCancel}
	on:close={handleNativeClose}
>
	{#if isOpen}
		<div class="modal-content">
			<div class="modal-header">
				<h2 class="modal-title">{title}</h2>
				<button
					type="button"
					class="close-button"
					on:click={handleClose}
					aria-label={$t.common.close}
				>
					<svg
						width="24"
						height="24"
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						stroke-width="2"
						aria-hidden="true"
					>
						<line x1="18" y1="6" x2="6" y2="18"></line>
						<line x1="6" y1="6" x2="18" y2="18"></line>
					</svg>
				</button>
			</div>
			<div class="modal-body">
				<slot />
			</div>
		</div>
	{/if}
</dialog>

<style>
	.modal-backdrop {
		position: fixed;
		inset: 0;
		width: 100%;
		height: 100%;
		max-width: none;
		max-height: none;
		margin: 0;
		padding: 0;
		border: none;
		background: rgba(0, 0, 0, 0.7);
		justify-content: center;
		align-items: center;
		box-sizing: border-box;
	}

	.modal-backdrop[open] {
		display: flex;
		animation: fadeIn 0.2s ease-out;
	}

	.modal-backdrop::backdrop {
		background: transparent;
	}

	@keyframes fadeIn {
		from {
			opacity: 0;
		}
		to {
			opacity: 1;
		}
	}

	.modal-content {
		background: var(--panel-bg);
		border: 1px solid var(--panel-border);
		border-radius: 16px;
		box-shadow: 0 16px 48px rgba(0, 0, 0, 0.5);
		max-width: 500px;
		width: calc(100% - 2rem);
		max-height: calc(100vh - 2rem);
		max-height: calc(100dvh - 2rem);
		overflow: hidden;
		animation: slideIn 0.3s ease-out;
		display: flex;
		flex-direction: column;
		margin: auto;
	}

	@keyframes slideIn {
		from {
			transform: translateY(-50px);
			opacity: 0;
		}
		to {
			transform: translateY(0);
			opacity: 1;
		}
	}

	.modal-header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 1rem;
		padding: 1rem 1rem 0 1.25rem;
		flex-shrink: 0;
	}

	.modal-title {
		margin: 0;
		font-size: 1.25rem;
		font-weight: 700;
		color: #f5f1e8;
	}

	.close-button {
		background: transparent;
		border: 1px solid var(--panel-border);
		color: #f5f1e8;
		cursor: pointer;
		padding: 0.5rem;
		display: flex;
		align-items: center;
		justify-content: center;
		transition: var(--transition-elegant);
		border-radius: 8px;
		flex-shrink: 0;
		width: 44px;
		height: 44px;
	}

	.close-button:hover {
		background: #ffffff14;
	}

	.modal-body {
		padding: 1rem 1.25rem 1.25rem;
		overflow-y: auto;
		flex: 1;
		display: flex;
		flex-direction: column;
	}

	.modal-body :global(p) {
		margin: 0 0 0.75rem 0;
		color: #d8d1c4;
		line-height: 1.6;
		font-size: 1.1rem;
	}
</style>
