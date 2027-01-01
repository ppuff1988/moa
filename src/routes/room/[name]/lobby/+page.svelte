<script lang="ts">
	import { page } from '$app/stores';
	import { goto } from '$app/navigation';
	import { onMount, onDestroy } from 'svelte';
	import { useRoomLobby } from '$lib/composables/useRoomLobby';
	import { useRoomDiscord } from '$lib/composables/useRoomDiscord';
	import { getSocket } from '$lib/utils/socket';
	import type { Player } from '$lib/types/game';
	import { useI18n } from '$lib/i18n';
	import ConfirmModal from '$lib/components/ui/ConfirmModal.svelte';
	import LoadingSpinner from '$lib/components/ui/LoadingSpinner.svelte';
	import BlockListModal from '$lib/components/room/BlockListModal.svelte';
	import DiscordVoiceCard from '$lib/components/room/DiscordVoiceCard.svelte';
	import RoomHeader from '$lib/components/room/RoomHeader.svelte';
	import LobbyNextStep from '$lib/components/room/LobbyNextStep.svelte';
	import RoleColorPicker from '$lib/components/room/RoleColorPicker.svelte';
	import SeatingSetup from '$lib/components/room/SeatingSetup.svelte';
	import PlayersGrid from '$lib/components/player/PlayersGrid.svelte';
	import type { Messages } from '$lib/i18n/messages/zh-TW';
	import type { LobbyStep } from '$lib/utils/lobby-step';
	import { addNotification } from '$lib/stores/notifications';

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
	let kickTarget: Player | null = null;
	let isKicking = false;
	/** 只有公開房可以勾選，每次開啟都重新選擇 */
	let blockRejoin = false;
	let isBlockListOpen = false;

	function requestKick(userId: number) {
		blockRejoin = false;
		kickTarget = $players.find((candidate) => candidate.userId === userId) ?? null;
	}

	async function confirmKick() {
		if (!kickTarget || isKicking) return;
		isKicking = true;
		await roomLobby.kickPlayer(kickTarget, blockRejoin);
		isKicking = false;
		closeKick();
	}

	function closeKick() {
		kickTarget = null;
		blockRejoin = false;
	}

	/** 選項由參數傳入，勾選後畫面才會跟著更新 */
	function kickMessage(
		messages: Messages,
		nickname: string,
		{ isPublic, block }: { isPublic: boolean; block: boolean }
	) {
		if (!isPublic) return messages.lobby.kickConfirm(nickname);
		return block
			? messages.lobby.blockConfirm(nickname)
			: messages.lobby.publicKickConfirm(nickname);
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
		isPublic
	} = roomLobby;

	const discord = useRoomDiscord(roomName);
	const { inviteUrl, canEdit } = discord;
	// 換房主後重讀連結與更換權限
	$: if ($isHost !== $canEdit) void discord.load();

	$: me = $players.find((player) => player.userId === $currentUser?.id);

	// 選角：鎖定前的選擇只存在這個畫面
	let roles: Array<{ id: number; name: string }> = [];
	let rolesFailed = false;
	let rolesRequest = 0;
	let selectedRole: number | null = null;
	let selectedColor: string | null = null;
	let isSubmitting = false;

	/** 可選角色依人數而定，人數改變時重新取得 */
	async function loadRoles(playerCount: number) {
		const request = ++rolesRequest;
		rolesFailed = false;
		try {
			const response = await fetch(`/api/roles?playerCount=${playerCount}`);
			if (!response.ok) throw new Error(`HTTP ${response.status}`);
			const data = await response.json();
			if (request === rolesRequest) roles = data.roles;
		} catch (error) {
			console.error('獲取角色列表失敗:', error);
			if (request === rolesRequest) rolesFailed = true;
		}
	}

	$: isSelecting = $gameStatus === 'selecting';
	$: playerCount = $players.length;
	$: if (isSelecting && playerCount > 0) void loadRoles(playerCount);
	$: takenColors = Object.fromEntries(
		$players
			.filter((player) => player.isReady && player.color && player.userId !== $currentUser?.id)
			.map((player) => [player.color, player.nickname])
	);
	// 已鎖定時以伺服器為準；未鎖定時保留選擇，但移除已不能選的
	$: if (me?.isReady) {
		selectedRole = me.roleId ?? selectedRole;
		selectedColor = me.color ?? selectedColor;
	} else {
		if (selectedColor && takenColors[selectedColor]) selectedColor = null;
		if (selectedRole && roles.length > 0 && !roles.some((role) => role.id === selectedRole)) {
			selectedRole = null;
		}
	}

	async function submit(request: () => Promise<unknown>) {
		if (isSubmitting) return;
		isSubmitting = true;
		await request();
		isSubmitting = false;
	}

	let seatingElement: HTMLElement;

	function handleAction(action: NonNullable<LobbyStep['action']>) {
		if (action === 'seats') {
			seatingElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
		} else if (action === 'lock') {
			const role = selectedRole;
			const color = selectedColor;
			if (role && color) void submit(() => roomLobby.lockSelection(role, color));
		} else if (action === 'ready') {
			void submit(() => roomLobby.setReady(true));
		} else {
			withConfirmedSeats(() =>
				submit(action === 'select' ? roomLobby.startSelection : roomLobby.startGame)
			);
		}
	}

	function handleUndo(target: NonNullable<LobbyStep['canUndo']>) {
		void submit(() =>
			target === 'lock' ? roomLobby.unlockSelection() : roomLobby.setReady(false)
		);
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
		// 沿用大廳的連線；連線較慢時再次初始化會中斷它，並移除大廳的監聽器
		const socket = getSocket();
		if (socket) discord.start(socket);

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
		discord.dispose();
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
			autoAssignRolesAndColors={$autoAssignRolesAndColors}
			onlineVotingEnabled={$onlineVotingEnabled}
			isPublic={$isPublic}
		/>

		<DiscordVoiceCard
			inviteUrl={$inviteUrl}
			canEdit={$canEdit}
			isPublic={$isPublic}
			onsave={discord.save}
		/>

		{#if $onlineVotingEnabled}
			<div class="online-voting-notice" role="note">
				<strong>{$t.lobby.onlineVotingNotice}</strong>
				<span>{$t.lobby.onlineVotingRules}</span>
			</div>
		{/if}

		{#if isSelecting}
			<RoleColorPicker
				{roles}
				loadFailed={rolesFailed}
				roleId={selectedRole}
				color={selectedColor}
				{takenColors}
				locked={Boolean(me?.isReady)}
				onrole={(roleId) => (selectedRole = roleId)}
				oncolor={(color) => (selectedColor = color)}
				onretry={() => loadRoles(playerCount)}
			/>
		{/if}

		<PlayersGrid
			players={$players}
			currentUserId={$currentUser?.id}
			isHost={$isHost}
			gameStatus={$gameStatus}
			autoAssignRolesAndColors={$autoAssignRolesAndColors}
			onOpenBlockList={$isPublic && $isHost ? () => (isBlockListOpen = true) : undefined}
			onKickPlayer={requestKick}
		/>

		<div bind:this={seatingElement}>
			<SeatingSetup
				{roomName}
				currentUserId={$currentUser?.id}
				isHost={$isHost}
				onready={(ready) => (seatingReady = ready)}
			/>
		</div>

		<LobbyNextStep
			state={{
				gameStatus: $gameStatus,
				autoAssign: $autoAssignRolesAndColors,
				isHost: $isHost,
				isReady: Boolean(me?.isReady),
				playerCount: $players.length,
				readyCount: $players.filter((player) => player.isReady).length,
				minPlayers,
				seatingReady,
				hasSelection: Boolean(selectedRole && selectedColor)
			}}
			busy={isSubmitting}
			onaction={handleAction}
			onundo={handleUndo}
		/>
	</div>

	<ConfirmModal
		danger
		isOpen={kickTarget !== null}
		title={$t.playerCard.kick}
		message={kickTarget
			? kickMessage($t, kickTarget.nickname, { isPublic: $isPublic, block: blockRejoin })
			: ''}
		confirmText={blockRejoin ? $t.lobby.blockConfirmButton : $t.lobby.kickConfirmButton}
		cancelText={$t.common.cancel}
		isProcessing={isKicking}
		onConfirm={confirmKick}
		onCancel={closeKick}
	>
		{#if $isPublic}
			<label class="block-option">
				<input type="checkbox" bind:checked={blockRejoin} disabled={isKicking} />
				{$t.lobby.blockToo}
			</label>
			<p class="block-scope">{$t.lobby.blockScope}</p>
		{/if}
	</ConfirmModal>

	<BlockListModal
		isOpen={isBlockListOpen && $isHost}
		{roomName}
		onclose={() => (isBlockListOpen = false)}
	/>
{/if}

<style>
	.lobby-container {
		position: relative;
		min-height: 100vh;
		min-height: 100svh;
		padding: 2rem;
		max-width: 1400px;
		margin: 0 auto;
		display: flex;
		flex-direction: column;
		align-items: stretch;
		width: 100%;
	}

	.block-option {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		min-height: 48px;
		margin-bottom: 0.75rem;
		padding: 0.5rem 1rem;
		border: 1px solid var(--panel-border);
		border-radius: 0.5rem;
		background: #ffffff0f;
		color: #f5f1e8;
		cursor: pointer;
	}

	.block-option input {
		width: 20px;
		height: 20px;
		margin: 0;
		accent-color: #dec18a;
	}

	:global(.modal-body) .block-scope {
		margin: 0 0 1.25rem;
		color: #c8c1b4;
		font-size: 0.875rem;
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
