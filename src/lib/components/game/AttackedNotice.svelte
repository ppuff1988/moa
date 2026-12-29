<script lang="ts">
	import Modal from '$lib/components/ui/Modal.svelte';
	import { useI18n } from '$lib/i18n';

	const t = useI18n();
	/** 輪到被攻擊的玩家時提醒一次；外觀與其他確認視窗相同，旁人看不出差別 */
	let { isOpen, onClose }: { isOpen: boolean; onClose: () => void } = $props();
</script>

<Modal {isOpen} title={$t.blockedAction.title} {onClose}>
	<p>{$t.blockedAction.description}</p>
	<button type="button" class="btn-gold" onclick={onClose}>{$t.blockedAction.acknowledge}</button>
</Modal>

<style>
	p {
		margin: 0 0 1.25rem;
		font-size: 1rem;
		line-height: 1.6;
		text-wrap: balance;
	}
	button {
		width: 100%;
	}
</style>
