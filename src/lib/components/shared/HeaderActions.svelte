<script lang="ts">
	import DiscordIcon from '$lib/components/ui/DiscordIcon.svelte';
	import ActionButton from '$lib/components/ui/ActionButton.svelte';
	import LanguageSwitcher from '$lib/components/ui/LanguageSwitcher.svelte';
	import ConfirmModal from '$lib/components/ui/ConfirmModal.svelte';
	import { useLeaveRoom } from '$lib/composables/useLeaveRoom';
	import { useI18n } from '$lib/i18n';

	const t = useI18n();

	export let roomName: string;
	export let gameStatus: string;
	export let onOpenHistory: (() => void) | undefined = undefined;
	/** 遊戲中的語音按鈕；沒有提供時不顯示 */
	export let voice: { label: string; onOpen: () => void } | undefined = undefined;

	const {
		showLeaveConfirmModal,
		isLeavingRoom,
		handleLeaveRoom,
		handleConfirmLeave,
		closeLeaveConfirmModal
	} = useLeaveRoom();
</script>

<div class="header-actions">
	<div class="language-slot"><LanguageSwitcher /></div>

	{#if voice}
		<button class="history-btn voice-btn" on:click={voice.onOpen}
			><DiscordIcon />{voice.label}</button
		>
	{/if}

	<!-- 查看行動歷史按鈕（僅在遊戲中顯示） -->
	{#if onOpenHistory && (gameStatus === 'playing' || gameStatus === 'finished')}
		<button class="history-btn" on:click={onOpenHistory}>{$t.roomHeader.viewHistory}</button>
	{/if}

	<!-- 明確離開房間按鈕；遊戲進行中離開後等待玩家重新加入 -->
	{#if gameStatus === 'waiting' || gameStatus === 'playing' || gameStatus === 'finished'}
		<ActionButton
			size="compact"
			variant="destructive"
			title={$t.leaveRoom.leave}
			subtitle=""
			onClick={handleLeaveRoom}
		/>
	{/if}
</div>

<ConfirmModal
	danger
	isOpen={$showLeaveConfirmModal}
	title={$t.leaveRoom.confirmTitle}
	message={$t.leaveRoom.confirmMessage}
	confirmText={$t.leaveRoom.confirm}
	isProcessing={$isLeavingRoom}
	onConfirm={() => handleConfirmLeave(roomName)}
	onCancel={closeLeaveConfirmModal}
/>

<style>
	.header-actions {
		display: flex;
		gap: 0.625rem;
		align-items: center;
		flex-shrink: 0;
	}

	.history-btn {
		padding: 0.5rem 1rem;
		background: rgba(255, 255, 255, 0.08);
		border: 1px solid rgba(255, 255, 255, 0.25);
		border-radius: calc(var(--radius) * 0.75);
		color: hsl(var(--foreground));
		font-weight: 600;
		font-size: 0.8125rem;
		cursor: pointer;
		transition: var(--transition-elegant);
		display: flex;
		align-items: center;
		gap: 0.375rem;
		white-space: nowrap;
	}

	.history-btn:hover {
		background: rgba(255, 255, 255, 0.15);
		border-color: rgba(255, 255, 255, 0.4);
	}

	.voice-btn {
		border-color: var(--discord-border);
		background: var(--discord-bg);
		color: var(--discord);
	}
	.voice-btn:hover {
		border-color: var(--discord);
		background: var(--discord-bg);
	}

	@media (max-width: 768px) {
		/* 手機放在頁首右上角，與左上角的返回按鈕對稱，不佔用下方按鈕的寬度 */
		.language-slot {
			position: absolute;
			top: 0.75rem;
			right: 0.75rem;
			z-index: 10;
			--switcher-height: 36px;
		}

		.header-actions {
			width: 100%;
			flex-wrap: wrap;
			justify-content: stretch;
			align-items: stretch;
		}

		.history-btn {
			min-height: 44px;
			font-size: 0.75rem;
			padding: 0.5rem 0.875rem;
			flex: 1;
			justify-content: center;
		}
	}
</style>
