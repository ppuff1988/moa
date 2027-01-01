<script lang="ts">
	import { goto, replaceState } from '$app/navigation';
	import { page } from '$app/state';
	import AnnouncementSection from '$lib/components/home/AnnouncementSection.svelte';
	import PublicRoomList from '$lib/components/home/PublicRoomList.svelte';
	import HomeLanding from '$lib/components/home/HomeLanding.svelte';
	import UpdateNotice from '$lib/components/home/UpdateNotice.svelte';
	import RoomForm from '$lib/components/room/RoomForm.svelte';
	import ConfirmModal from '$lib/components/ui/ConfirmModal.svelte';
	import LanguageSwitcher from '$lib/components/ui/LanguageSwitcher.svelte';
	import MainTitle from '$lib/components/ui/MainTitle.svelte';
	import UserArea from '$lib/components/ui/UserArea.svelte';
	import { useLeaveRoom } from '$lib/composables/useLeaveRoom';
	import { useI18n } from '$lib/i18n';
	import { addNotification } from '$lib/stores/notifications';
	import { logout as logoutUser } from '$lib/utils/jwt';
	import { getRoomPath } from '$lib/utils/roomPath';
	import { onMount, tick } from 'svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const t = useI18n();

	// 使用 writable $derived 模式：允許本地覆寫,同時自動同步伺服器資料
	let userOverride = $state<typeof data.user>(null);
	let currentGameOverride = $state<typeof data.currentGame>(null);

	let user = $derived(userOverride ?? data.user);
	let currentGame = $derived(currentGameOverride ?? data.currentGame);
	/** 上一局已經結束時可以再開房或加入，只另外提供回看 */
	let isInRoom = $derived(currentGame !== null && currentGame.status !== 'finished');
	/** 公開局被結束後回到首頁，顯示一次 */
	let gameEnded = $state(page.url.searchParams.has('ended'));

	$effect(() => {
		console.log('🏠 首頁載入，User:', user ? `${user.email} (已登入)` : '未登入');
		console.log('   Current game:', currentGame);
	});

	let showRoomForm = $state(false);
	let roomFormMode: 'create' | 'join' = $state('create');
	let initialRoomName = $state('');

	const {
		showLeaveConfirmModal,
		isLeavingRoom,
		handleLeaveRoom,
		closeLeaveConfirmModal,
		handleConfirmLeave
	} = useLeaveRoom();

	function createRoom() {
		roomFormMode = 'create';
		showRoomForm = true;
	}

	function joinRoom() {
		roomFormMode = 'join';
		showRoomForm = true;
	}

	function closeRoomForm() {
		showRoomForm = false;
		initialRoomName = '';
	}

	function requireLogin() {
		addNotification((m) => m.lobby.authFailed, 'error');
		void goto('/auth/login', { replaceState: true, invalidateAll: true });
	}

	async function logout() {
		// 清除本地覆寫狀態
		userOverride = null;
		currentGameOverride = null;

		// 使用統一的登出函數（會清除 session、JWT 並重定向）
		await logoutUser();
	}

	function handleProfileUpdate(updatedUser: { nickname: string; avatar: string | null }) {
		if (user) {
			userOverride = {
				...user,
				nickname: updatedUser.nickname,
				avatar: updatedUser.avatar
			};
		}
	}

	function backToRoom() {
		if (!currentGame) return;

		window.location.href = getRoomPath(currentGame.roomName, currentGame.status);
	}

	// 防止瀏覽器快取造成的登出後返回問題
	onMount(() => {
		// 開啟分享的房間連結但還沒加入：直接顯示已填好房號的加入視窗
		const invitedRoom = page.url.searchParams.get('join');
		if (invitedRoom) {
			if (user && !isInRoom) {
				initialRoomName = invitedRoom;
				joinRoom();
			}
		}
		if (invitedRoom || gameEnded) {
			// 網址用過就清掉，重新整理不會再次跳出
			void tick().then(() => replaceState('/', {}));
		}

		// 監聯 pageshow 事件，檢測頁面是否從快取恢復
		const handlePageShow = (event: PageTransitionEvent) => {
			// 如果頁面是從快取恢復的，強制重新載入以確保 session 狀態正確
			if (event.persisted) {
				window.location.reload();
			}
		};

		window.addEventListener('pageshow', handlePageShow);

		return () => {
			window.removeEventListener('pageshow', handlePageShow);
		};
	});
</script>

{#if showRoomForm}
	<RoomForm
		mode={roomFormMode}
		{initialRoomName}
		defaultDiscordInvite={data.defaultDiscordInviteUrl ?? ''}
		onCancel={closeRoomForm}
	/>
{/if}

{#if user}
	<!-- 已登入用戶界面 -->
	<ConfirmModal
		danger
		isOpen={$showLeaveConfirmModal}
		title={$t.leaveRoom.confirmTitle}
		message={$t.leaveRoom.confirmMessage}
		confirmText={$t.leaveRoom.confirm}
		cancelText={$t.common.cancel}
		isProcessing={$isLeavingRoom}
		onConfirm={() =>
			handleConfirmLeave(currentGame?.roomName || '', () => {
				currentGameOverride = null;
			})}
		onCancel={closeLeaveConfirmModal}
	/>

	<div class="language-slot"><LanguageSwitcher /></div>

	<UserArea
		userId={user.id}
		nickname={user.nickname}
		email={user.email}
		avatar={user.avatar || null}
		onLogout={logout}
		onProfileUpdate={handleProfileUpdate}
	/>

	<div class="main-content">
		<MainTitle title={$t.common.siteName} subtitle={$t.home.subtitle} />

		{#if data.showUpdateNotice}
			<UpdateNotice />
		{/if}

		<div class="buttons-section">
			{#if isInRoom}
				<button type="button" class="btn-gold" on:click={backToRoom}>{$t.home.backToRoom}</button>
				<button type="button" class="btn-danger" on:click={handleLeaveRoom}
					>{$t.leaveRoom.leave}</button
				>
			{:else}
				<button type="button" class="btn-gold" on:click={createRoom}>
					<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>{$t.home
						.createRoom}
				</button>
				<button type="button" class="btn-quiet" on:click={joinRoom}>
					<svg viewBox="0 0 24 24" aria-hidden="true"
						><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3" /></svg
					>{$t.home.joinRoom}
				</button>
			{/if}
		</div>

		{#if !isInRoom}
			<PublicRoomList
				notice={gameEnded ? (m) => m.publicRooms.gameEnded : null}
				onunauthorized={requireLogin}
			/>
		{/if}

		{#if currentGame && !isInRoom}
			<a
				class="leaderboard-link review-link"
				href={getRoomPath(currentGame.roomName, currentGame.status)}>{$t.home.reviewLastGame}</a
			>
		{/if}
		<a class="leaderboard-link" href="/leaderboard"
			>{$t.home.leaderboardLink} <span aria-hidden="true">↗</span></a
		>
		<AnnouncementSection />
		<p class="footer-text">{$t.home.footer}</p>
	</div>
{:else}
	<HomeLanding />
{/if}

<style>
	.leaderboard-link {
		color: hsl(var(--secondary));
		font-size: 0.9375rem;
		padding: 0.75rem 1rem;
		border: 1px solid hsl(var(--secondary) / 0.3);
		border-radius: 0.25rem;
	}
	.review-link {
		margin-bottom: 1rem;
	}
	.leaderboard-link:focus-visible {
		outline: 2px solid hsl(var(--secondary));
		outline-offset: 4px;
	}
	/* 左上角，與右上角的使用者選單對稱 */
	.language-slot {
		position: absolute;
		top: 2rem;
		left: 2rem;
		z-index: 100;
	}
	/* 已登入用戶的樣式（保持原有） */
	.main-content {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		min-height: 100vh;
		min-height: 100svh;
		text-align: center;
		/* 上方保留語言與使用者選單的空間，避免內容較高時壓到標題 */
		padding: 7rem 2rem 2rem;
		position: relative;
		z-index: 1;
	}

	.buttons-section {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.75rem;
		width: 100%;
		max-width: 42rem;
		margin-bottom: 2rem;
	}
	.buttons-section button {
		gap: 0.375rem;
		min-height: 52px;
		padding-inline: 0.25rem;
	}
	.buttons-section svg {
		flex: none;
		width: 1.25rem;
		height: 1.25rem;
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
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
		.language-slot {
			top: 1rem;
			left: 1rem;
		}
		.main-content {
			padding: 4.5rem 1rem 2rem;
		}
	}
</style>
