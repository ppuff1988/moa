<script lang="ts">
	import { page } from '$app/stores';
	import { goto } from '$app/navigation';
	import { onMount, onDestroy } from 'svelte';
	import { useRoomLobby } from '$lib/composables/useRoomLobby';
	import { useI18n } from '$lib/i18n';
	import ConfirmModal from '$lib/components/ui/ConfirmModal.svelte';
	import LoadingSpinner from '$lib/components/ui/LoadingSpinner.svelte';
	import RoomHeader from '$lib/components/room/RoomHeader.svelte';
	import SeatingSetup from '$lib/components/room/SeatingSetup.svelte';
	import PlayersGrid from '$lib/components/player/PlayersGrid.svelte';
	import NotificationManager from '$lib/components/notification/NotificationManager.svelte';
	import { addNotification, currentGameStatus } from '$lib/stores/notifications';

	const t = useI18n();

	const minPlayers = 6;
	const maxPlayers = 8;
	let seatingReady = false;
	function withConfirmedSeats(action: () => void) {
		if (!seatingReady) {
			addNotification((m) => m.lobby.confirmSeatsFirst, 'warning');
			return;
		}
		action();
	}

	/** 等待房主確認移出的玩家 */
	let kickTarget: { userId: number; nickname: string } | null = null;
	let isKicking = false;

	function requestKick(userId: number) {
		const player = $players.find((candidate) => candidate.userId === userId);
		if (player) kickTarget = { userId, nickname: player.nickname };
	}

	async function confirmKick() {
		if (!kickTarget || isKicking) return;
		isKicking = true;
		await roomLobby.kickPlayer(kickTarget.userId);
		isKicking = false;
		kickTarget = null;
	}

	// 從 URL 獲取房間名稱
	const roomName = $page.params.name || '';

	// 使用 composable 管理房間邏輯 - 只创建一次
	const roomLobby = useRoomLobby(roomName);
	const {
		currentUser,
		players,
		isLoading,
		isHost,
		gameStatus,
		autoAssignRolesAndColors,
		onlineVotingEnabled,
		allPlayersReady
	} = roomLobby;

	// 計算底部裝飾文字
	$: footerText =
		$players.length < minPlayers
			? $t.lobby.waitingForPlayers
			: $autoAssignRolesAndColors && !$allPlayersReady
				? $t.lobby.waitingForReady
				: $t.lobby.waitingForHost;

	// 同步遊戲狀態到通知系統
	$: if ($gameStatus) {
		currentGameStatus.set($gameStatus);
	}

	// 監聽遊戲狀態變化，當遊戲已經開始或完成時導向遊戲頁面
	$: if ($gameStatus && ($gameStatus === 'playing' || $gameStatus === 'finished') && !$isLoading) {
		// 使用絕對路徑導航到遊戲頁面
		goto(`/room/${encodeURIComponent(roomName)}/game`, { replaceState: true, invalidateAll: true });
	}

	let destroyed = false;

	onMount(async () => {
		await roomLobby.initialize();
		if (destroyed) return;

		// 初始化完成後，檢查遊戲狀態，如果已經進入選角、遊戲中或完成就導向 game
		const status = $gameStatus;
		if (status && (status === 'playing' || status === 'finished')) {
			goto(`/room/${encodeURIComponent(roomName)}/game`, {
				replaceState: true,
				invalidateAll: true
			});
		}
	});

	onDestroy(() => {
		destroyed = true;
		roomLobby.cleanup();
	});
</script>

{#if $isLoading}
	<LoadingSpinner message={$t.lobby.loadingRoom} />
{:else}
	<div class="lobby-container" data-testid="lobby-container">
		<RoomHeader
			{roomName}
			gameStatus={$gameStatus}
			playerCount={$players.length}
			{maxPlayers}
			{minPlayers}
			isHost={$isHost}
			autoAssignRolesAndColors={$autoAssignRolesAndColors}
			onlineVotingEnabled={$onlineVotingEnabled}
			allPlayersReady={$allPlayersReady}
			players={$players}
			onStartSelection={() => withConfirmedSeats(roomLobby.startSelection)}
			onStartGame={() => withConfirmedSeats(roomLobby.startGame)}
		/>

		{#if $onlineVotingEnabled}
			<div class="online-voting-notice" role="note">
				<strong>{$t.lobby.onlineVotingNotice}</strong>
				<span>{$t.lobby.onlineVotingRules}</span>
			</div>
		{/if}

		<PlayersGrid
			players={$players}
			currentUserId={$currentUser?.id}
			isHost={$isHost}
			gameStatus={$gameStatus}
			autoAssignRolesAndColors={$autoAssignRolesAndColors}
			{roomName}
			onKickPlayer={requestKick}
			onToggleReady={roomLobby.setReady}
		/>

		<SeatingSetup
			{roomName}
			currentUserId={$currentUser?.id}
			isHost={$isHost}
			onready={(ready) => (seatingReady = ready)}
		/>

		<div class="footer-wrapper">
			<p class="footer-text">{footerText}</p>
		</div>
	</div>

	<NotificationManager />
	<ConfirmModal
		isOpen={kickTarget !== null}
		title={$t.playerCard.kick}
		message={kickTarget ? $t.lobby.kickConfirm(kickTarget.nickname) : ''}
		confirmText={$t.lobby.kickConfirmButton}
		cancelText={$t.common.cancel}
		isProcessing={isKicking}
		onConfirm={confirmKick}
		onCancel={() => (kickTarget = null)}
	/>
{/if}

<style>
	.lobby-container {
		position: relative;
		min-height: 100vh;
		padding: 2rem;
		max-width: 1400px;
		margin: 0 auto;
		display: flex;
		flex-direction: column;
		align-items: stretch;
		width: 100%;
	}

	.footer-wrapper {
		display: flex;
		justify-content: center;
		width: 100%;
	}

	.online-voting-notice {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		margin-bottom: 1rem;
		padding: 0.75rem 1rem;
		border: 1px solid hsl(var(--secondary) / 0.45);
		border-radius: var(--radius);
		background: hsl(var(--secondary) / 0.1);
		color: hsl(var(--foreground));
		line-height: 1.5;
	}

	.online-voting-notice strong {
		white-space: nowrap;
		color: hsl(var(--secondary));
	}

	.online-voting-notice span {
		color: hsl(var(--muted-foreground));
	}

	.footer-text {
		margin-top: 2rem;
		color: hsl(var(--muted-foreground));
		font-size: 1.1rem;
		font-style: italic;
		opacity: 0.8;
		display: flex;
		align-items: center;
		gap: 1rem;
		width: 100%;
		max-width: 600px;
	}

	.footer-text::before,
	.footer-text::after {
		content: '';
		flex: 1;
		height: 1px;
		background: linear-gradient(
			to right,
			transparent,
			hsl(var(--muted-foreground) / 0.3),
			transparent
		);
	}

	@media (max-width: 768px) {
		.lobby-container {
			padding: 1rem;
		}

		.online-voting-notice {
			align-items: flex-start;
			flex-direction: column;
			gap: 0.25rem;
		}
	}
</style>
