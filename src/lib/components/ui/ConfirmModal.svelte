<script lang="ts">
	import { useI18n } from '$lib/i18n';
	import Modal from './Modal.svelte';

	const t = useI18n();

	export let isOpen = false;
	export let title: string | undefined = undefined;
	export let message = '';
	export let confirmText: string | undefined = undefined;
	export let cancelText: string | undefined = undefined;
	/** 無法復原或會離開目前流程的動作，確認按鈕改用紅色 */
	export let danger = false;
	export let isProcessing = false;
	export let onConfirm: () => void = () => {};
	export let onCancel: () => void = () => {};
</script>

<Modal {isOpen} title={title ?? $t.common.confirm} onClose={onCancel}>
	<div>
		<p class="modal-message">{message}</p>
		<slot />
		<div class="modal-actions">
			<button class="btn-quiet btn-cancel" on:click={onCancel} disabled={isProcessing}>
				{cancelText ?? $t.common.cancel}
			</button>
			<button
				class="{danger ? 'btn-danger' : 'btn-gold'} btn-confirm"
				on:click={onConfirm}
				disabled={isProcessing}
			>
				{#if isProcessing}
					{$t.common.processing}
				{:else}
					{confirmText ?? $t.common.confirm}
				{/if}
			</button>
		</div>
	</div>
</Modal>

<style>
	.modal-message {
		margin: 0 0 1.25rem;
		font-size: 1rem;
		line-height: 1.6;
		text-wrap: pretty;
		overflow-wrap: anywhere;
	}

	.modal-actions {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.75rem;
	}
</style>
