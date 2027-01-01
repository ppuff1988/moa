import { goto } from '$app/navigation';
import { useI18n } from '$lib/i18n';
import { resolveText } from '$lib/i18n/display-text';
import type { Messages } from '$lib/i18n/messages/zh-TW';
import { addNotification } from '$lib/stores/notifications';
import type { Player, User } from '$lib/types/game';
import { getSocket, initSocket } from '$lib/utils/socket';
import { derived, get, writable } from 'svelte/store';

interface GameData {
	id: string;
	status: string;
	hostId: number;
	roomName: string;
	playerCount: number;
	isPublic: boolean;
	autoAssignRolesAndColors: boolean;
	onlineVotingEnabled: boolean;
}

/** 須在元件初始化時呼叫。 */
export function useRoomLobby(roomName: string) {
	const t = useI18n();

	// Create stores
	const currentUser = writable<User | null>(null);
	const players = writable<Player[]>([]);
	const isLoading = writable<boolean>(true);
	const isHost = writable<boolean>(false);
	const gameStatus = writable<string>('waiting');
	const autoAssignRolesAndColors = writable<boolean>(false);
	const onlineVotingEnabled = writable<boolean>(false);
	const isPublic = writable<boolean>(false);
	const allPlayersReady = writable<boolean>(false);

	let socket: ReturnType<typeof getSocket> = null;
	let pollingInterval: ReturnType<typeof setInterval> | null = null;
	let hasForceEnded = false;
	// 離開大廳後，進行中的初始化與請求不得再更新狀態、導頁或啟動輪詢。
	let isDisposed = false;
	let initialFetchTimer: ReturnType<typeof setTimeout> | null = null;
	let startNavigationTimer: ReturnType<typeof setTimeout> | null = null;

	// Derived store to check if all players are ready
	const checkAllPlayersReady = derived(players, ($players) => {
		if ($players.length === 0) return false;
		return $players.every((p) => p.isReady);
	});

	checkAllPlayersReady.subscribe((value) => {
		allPlayersReady.set(value);
	});

	// 遊戲提前終止：由 socket 事件或房間狀態同步觸發，只處理一次。
	function handleForceEnded(reason?: string) {
		if (hasForceEnded) return;
		hasForceEnded = true;
		stopPolling();
		const message = resolveText(reason || ((m: Messages) => m.lobby.forceEnded), get(t));

		// 立即導向首頁
		void goto('/', { replaceState: true, invalidateAll: true });

		// 延遲顯示 alert，避免阻塞導航
		setTimeout(() => {
			alert(message);
		}, 100);
	}

	// 部分更新缺少設定時保留目前的值，避免準備按鈕與模式說明短暫消失。
	function applyGameData(game: Partial<GameData>) {
		if (game.status !== undefined) gameStatus.set(game.status);
		if (typeof game.autoAssignRolesAndColors === 'boolean') {
			autoAssignRolesAndColors.set(game.autoAssignRolesAndColors);
		}
		if (typeof game.onlineVotingEnabled === 'boolean') {
			onlineVotingEnabled.set(game.onlineVotingEnabled);
		}
		if (typeof game.isPublic === 'boolean') isPublic.set(game.isPublic);
		const user = get(currentUser);
		if (user && game.hostId !== undefined) {
			isHost.set(game.hostId === user.id);
		}
	}

	// 曾成功載入過房間；用來分辨「開啟別人分享的連結」與「中途離開房間」
	let hasLoadedRoom = false;

	// 獲取房間狀態（用於 polling）
	async function fetchRoomState() {
		try {
			const roomResponse = await fetch(`/api/room/${encodeURIComponent(roomName)}`, {
				credentials: 'include'
			});
			if (isDisposed) return false;

			if (!roomResponse.ok) {
				if (roomResponse.status === 401) {
					addNotification((m) => m.lobby.authFailed, 'error');
					await goto('/auth/login', { replaceState: true, invalidateAll: true });
				} else if (roomResponse.status === 403) {
					addNotification((m) => m.lobby.notInRoom, 'error');
					// 從分享的連結進來、還沒加入的人，回首頁後直接開啟已填好房號的加入視窗
					const home = hasLoadedRoom ? '/' : `/?join=${encodeURIComponent(roomName)}`;
					await goto(home, { replaceState: true, invalidateAll: true });
				} else if (roomResponse.status === 404) {
					addNotification((m) => m.lobby.roomNotFound, 'error');
					await goto('/', { replaceState: true, invalidateAll: true });
				}
				return false;
			}

			const roomData = await roomResponse.json();
			if (isDisposed) return false;

			// 驗證數據結構
			if (roomData && roomData.game) {
				if (roomData.game.status === 'terminated') {
					if (roomData.game.isPublic && !hasLoadedRoom) {
						// 重新開啟已結束的公開局：回首頁說明，不必再跳視窗。
						hasForceEnded = true;
						await goto('/?ended=1', { replaceState: true, invalidateAll: true });
						return false;
					}
					// 可能錯過 game-force-ended 事件，以資料庫狀態補上。
					handleForceEnded();
					return false;
				}
				applyGameData(roomData.game);
				hasLoadedRoom = true;
			}

			if (roomData && roomData.players && Array.isArray(roomData.players)) {
				players.set(roomData.players);
			}

			return true;
		} catch (error) {
			console.error('獲取房間資訊失敗:', error);
			return false;
		}
	}

	// 啟動 polling（作為 socket 的備份機制）
	function startPolling() {
		// 清除舊的 polling
		if (pollingInterval) {
			clearInterval(pollingInterval);
		}

		// 每 5 秒更新一次房間狀態（作為 socket 的備份）
		pollingInterval = setInterval(async () => {
			await fetchRoomState();
		}, 5000);

		console.log('[useRoomLobby] 已啟動 polling 機制（每 5 秒）');
	}

	// 停止 polling
	function stopPolling() {
		if (pollingInterval) {
			clearInterval(pollingInterval);
			pollingInterval = null;
			console.log('[useRoomLobby] 已停止 polling 機制');
		}
	}

	function joinRoomSocket() {
		if (socket?.connected) {
			socket.emit('join-room', roomName);
		}
	}

	// Initialize room
	async function initialize() {
		try {
			isLoading.set(true);

			// Fetch current user info with credentials
			const userResponse = await fetch('/api/user/profile', {
				credentials: 'include'
			});
			if (!userResponse.ok) {
				throw new Error('無法獲取用戶信息');
			}
			const userData = await userResponse.json();
			if (isDisposed) return;
			currentUser.set(userData);

			// Initialize socket connection first
			socket = initSocket();
			const wasConnected = socket.connected;

			// Set up socket event listeners
			setupSocketListeners();

			if (wasConnected) {
				// An already-connected shared socket does not emit connect again.
				joinRoomSocket();
			} else {
				// The persistent connect listener joins after the initial connection or any reconnect.
				await new Promise<void>((resolve) => {
					socket?.once('connect', resolve);

					// Fallback: do not block room loading if the socket is still connecting.
					setTimeout(resolve, 1000);
				});
				if (isDisposed) return;
			}

			// Wait a bit for socket join to complete, then fetch room state
			// The socket event will populate most data, but we fetch to ensure consistency
			initialFetchTimer = setTimeout(async () => {
				initialFetchTimer = null;
				const success = await fetchRoomState();
				if (success && !isDisposed) {
					// 啟動 polling 機制作為 socket 的備份
					startPolling();
				}
			}, 500);
		} catch (error) {
			if (isDisposed) return;
			console.error('初始化房間失敗:', error);
			addNotification((m) => m.lobby.loadFailed, 'error');
			await goto('/', { replaceState: true });
		} finally {
			isLoading.set(false);
		}
	}

	// 追蹤是否已設置監聽器（避免重複註冊）
	let listenersSetup = false;

	// Set up socket event listeners
	function setupSocketListeners() {
		if (!socket) return;

		// 如果已經設置過，先完全清理
		if (listenersSetup) {
			console.log('[useRoomLobby] 檢測到重複設置監聽器，先清理舊的');
			cleanupSocketListeners();
		}

		listenersSetup = true;
		console.log('[useRoomLobby] 設置 socket 監聽器');
		socket.on('connect', joinRoomSocket);

		// Room update event
		socket.on('room-update', (data: { game?: Partial<GameData>; players?: Player[] }) => {
			if (data.players) {
				players.set(data.players);
			}

			if (data.game) {
				applyGameData(data.game);
			}
		});

		// Player joined event
		socket.on(
			'player-joined',
			(data: { userId: number; nickname: string; avatar?: string | null }) => {
				console.log('[useRoomLobby] 📥 收到 player-joined 事件:', data.nickname);
				addNotification((m) => m.lobby.playerJoined(data.nickname), 'info');
			}
		);

		// Player left event
		socket.on('player-left', (data: { userId: number; nickname: string }) => {
			console.log('[useRoomLobby] 📥 收到 player-left 事件:', data.nickname);
			// 在 selecting 狀態下不顯示通知（避免干擾選角）
			const status = get(gameStatus);
			if (status !== 'selecting') {
				addNotification((m) => m.lobby.playerLeft(data.nickname), 'info');
			}
		});

		// Player kicked event
		socket.on('player-kicked', (data: { userId: number; nickname?: string; blocked?: boolean }) => {
			const user = get(currentUser);
			if (user && data.userId === user.id) {
				addNotification((m) => {
					if (!get(isPublic)) return m.lobby.youWereKicked;
					return data.blocked ? m.lobby.removedAndBlocked : m.lobby.removedCanRejoin;
				}, 'error');
				void goto('/', { replaceState: true });
			} else {
				addNotification((m) => m.lobby.playerKicked(data.nickname || m.common.player), 'info');
			}
		});

		// Game started event
		socket.on('game-started', () => {
			addNotification((m) => m.lobby.gameStarting, 'success');
			// Navigate to game page
			const targetPath = `/room/${encodeURIComponent(roomName)}/game`;
			startNavigationTimer = setTimeout(() => {
				void goto(targetPath, { replaceState: false });
			}, 1000);
		});

		// Selection started event
		socket.on('selection-started', async () => {
			gameStatus.set('selecting');
			addNotification((m) => m.lobby.selectionStarted, 'success');

			// 強制重新獲取房間狀態，確保所有玩家的 UI 都更新
			try {
				const roomResponse = await fetch(`/api/room/${encodeURIComponent(roomName)}`, {
					credentials: 'include'
				});

				if (roomResponse.ok) {
					const roomData = await roomResponse.json();
					if (isDisposed) return;
					if (roomData && roomData.game) {
						gameStatus.set(roomData.game.status);
					}
					if (roomData && roomData.players && Array.isArray(roomData.players)) {
						players.set(roomData.players);
					}
				}
			} catch (error) {
				console.error('[📥 selection-started] 重新獲取房間狀態失敗:', error);
			}
		});

		// Player locked role
		socket.on(
			'player-locked',
			(data: {
				playerId: string;
				userId: number;
				color: string;
				colorCode: string;
				isReady: boolean;
			}) => {
				players.update((p) => {
					return p.map((player) => {
						if (player.userId === data.userId) {
							return {
								...player,
								isReady: data.isReady,
								color: data.color,
								colorCode: data.colorCode
							};
						}
						return player;
					});
				});
			}
		);

		// Player unlocked role
		socket.on('player-unlocked', (data: { playerId: string; userId: number; isReady: boolean }) => {
			players.update((p) => {
				return p.map((player) => {
					if (player.userId === data.userId) {
						return {
							...player,
							roleId: null,
							isReady: data.isReady,
							color: null,
							colorCode: undefined
						};
					}
					return player;
				});
			});
		});

		// Game force ended event (人數不足強制結束)
		socket.on(
			'game-force-ended',
			(data: {
				reason: string;
				playerLeft?: { userId: number; nickname: string };
				kickedPlayer?: { userId: number; nickname: string };
			}) => {
				console.log('[📥 game-force-ended] 收到強制結束事件:', data.reason);
				handleForceEnded(data.reason);
			}
		);

		// Room closed event
		socket.on('room-closed', (data: { message: string; roomName: string }) => {
			addNotification(data.message || ((m: Messages) => m.lobby.roomClosed), 'warning');
			void goto('/', { replaceState: true });
		});

		// Error event
		socket.on('error', (data: { message: string }) => {
			console.error('[📥 error] Socket 錯誤:', data.message);
			addNotification(data.message || ((m: Messages) => m.lobby.unknownError), 'error');

			// 如果房間不存在，導向首頁
			if (data.message === '房間不存在') {
				void goto('/', { replaceState: true });
			}
		});
	}

	// Leave room
	async function leaveRoom() {
		try {
			const response = await fetch(`/api/room/${encodeURIComponent(roomName)}/leave`, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json'
				},
				credentials: 'include'
			});

			if (response.ok) {
				addNotification((m) => m.lobby.leftRoom, 'success');
				// 不需要手動 emit leave-room，讓 disconnect 自然觸發清理
				// 這樣可以避免重複廣播 player-left 通知
				await goto('/', { replaceState: true });
			} else {
				const errorData = await response.json();
				console.error('[前端] 離開房間失敗:', errorData);
				addNotification(errorData.message || ((m: Messages) => m.leaveRoom.failed), 'error');
			}
		} catch (error) {
			console.error('[前端] 離開房間發生錯誤:', error);
			addNotification((m) => m.leaveRoom.failed, 'error');
		}
	}

	// Start selection phase
	async function startSelection() {
		try {
			const response = await fetch(`/api/room/${encodeURIComponent(roomName)}/start-selection`, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json'
				},
				credentials: 'include'
			});

			if (!response.ok) {
				const data = await response.json();
				addNotification(data.message || ((m: Messages) => m.lobby.startSelectionFailed), 'error');
			}
			// Success will be handled by socket event
		} catch (error) {
			console.error('開始選角失敗:', error);
			addNotification((m) => m.lobby.startSelectionFailed, 'error');
		}
	}

	// Start game
	async function startGame() {
		try {
			const response = await fetch(`/api/room/${encodeURIComponent(roomName)}/start`, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json'
				},
				credentials: 'include'
			});

			if (!response.ok) {
				const data = await response.json();
				addNotification(data.message || ((m: Messages) => m.lobby.startGameFailed), 'error');
			}
			// Success will be handled by socket event
		} catch (error) {
			console.error('開始遊戲失敗:', error);
			addNotification((m) => m.lobby.startGameFailed, 'error');
		}
	}

	async function setReady(isReady: boolean) {
		try {
			const response = await fetch(`/api/room/${encodeURIComponent(roomName)}/ready`, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				credentials: 'include',
				body: JSON.stringify({ isReady })
			});

			const data = await response.json();
			if (!response.ok) {
				addNotification(data.message || ((m: Messages) => m.lobby.updateReadyFailed), 'error');
				return;
			}

			const user = get(currentUser);
			if (user) {
				players.update(($players) =>
					$players.map((player) =>
						player.userId === user.id ? { ...player, isReady: data.isReady } : player
					)
				);
			}
		} catch (error) {
			console.error('更新準備狀態失敗:', error);
			addNotification((m) => m.lobby.updateReadyFailed, 'error');
		}
	}

	/** 選角階段：鎖定自己的角色與顏色 */
	async function lockSelection(roleId: number, color: string) {
		await changeSelection('lock-role', (m) => m.playerCard.lockFailed, { roleId, color });
	}

	async function unlockSelection() {
		await changeSelection('unlock-role', (m) => m.playerCard.unlockFailed);
	}

	async function changeSelection(
		endpoint: 'lock-role' | 'unlock-role',
		failed: (m: Messages) => string,
		selection?: { roleId: number; color: string }
	) {
		try {
			const response = await fetch(`/api/room/${encodeURIComponent(roomName)}/${endpoint}`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				credentials: 'include',
				body: selection ? JSON.stringify(selection) : undefined
			});
			const data = await response.json();
			if (isDisposed) return;
			if (!response.ok) {
				addNotification(data.message || failed, 'error');
				// 顏色剛被別人選走時，立即更新名單
				await fetchRoomState();
				return;
			}
			const user = get(currentUser);
			players.update(($players) =>
				$players.map((player) =>
					player.userId === user?.id
						? {
								...player,
								isReady: Boolean(selection),
								roleId: selection?.roleId ?? null,
								color: selection?.color ?? null
							}
						: player
				)
			);
		} catch (error) {
			console.error('更新角色選擇失敗:', error);
			addNotification(failed, 'error');
		}
	}

	// Kick player
	async function kickPlayer(target: Pick<Player, 'id' | 'userId'>, blockRejoin = false) {
		try {
			const response = await fetch(`/api/room/${encodeURIComponent(roomName)}/kick`, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json'
				},
				body: JSON.stringify({
					targetUserId: target.userId,
					targetPlayerId: target.id,
					blockRejoin
				}),
				credentials: 'include'
			});

			if (response.ok) {
				addNotification((m) => m.lobby.kickSucceeded, 'success');
			} else {
				const data = await response.json();
				addNotification(data.message || ((m: Messages) => m.lobby.kickFailed), 'error');
			}
		} catch (error) {
			console.error('踢出玩家失敗:', error);
			addNotification((m) => m.lobby.kickFailed, 'error');
		}
	}

	// 清理 socket 監聽器
	function cleanupSocketListeners() {
		if (socket) {
			console.log('[useRoomLobby] 清理 socket 監聽器');
			// Remove all event listeners
			socket.off('room-update');
			socket.off('player-joined');
			socket.off('player-left');
			socket.off('player-kicked');
			socket.off('game-started');
			socket.off('selection-started');
			socket.off('player-locked');
			socket.off('player-unlocked');
			socket.off('room-closed');
			socket.off('game-force-ended');
			socket.off('error');
			socket.off('connect', joinRoomSocket);
			listenersSetup = false;
		}
	}

	// Cleanup
	function cleanup() {
		isDisposed = true;
		if (initialFetchTimer) clearTimeout(initialFetchTimer);
		if (startNavigationTimer) clearTimeout(startNavigationTimer);
		// 停止 polling
		stopPolling();
		// 清理監聽器
		cleanupSocketListeners();
	}

	return {
		// Stores
		currentUser,
		players,
		isLoading,
		isHost,
		gameStatus,
		autoAssignRolesAndColors,
		onlineVotingEnabled,
		isPublic,
		allPlayersReady,

		// Methods
		initialize,
		cleanup,
		leaveRoom,
		startSelection,
		startGame,
		setReady,
		lockSelection,
		unlockSelection,
		kickPlayer
	};
}
