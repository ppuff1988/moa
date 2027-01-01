<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';
	import { useI18n } from '$lib/i18n';
	import type { Messages } from '$lib/i18n/messages/zh-TW';
	import { useRoomDiscord } from '$lib/composables/useRoomDiscord';
	import { GameService } from '$lib/services/gameService';
	import { findArchivedRoom } from '$lib/services/rematchService';
	import { createGameState } from '$lib/stores/gameState';
	import { addNotification } from '$lib/stores/notifications';
	import { createFinalResultLoader } from '$lib/utils/finalResultLoader';
	import { createLatestRequestTracker } from '$lib/utils/latestRequest';
	import { getRoomPath, isLobbyStatus } from '$lib/utils/roomPath';
	import { synchronizeNextRound } from '$lib/utils/nextRound';
	import { mergeRoomPresence } from '$lib/utils/roomPresence';
	import { disconnectSocket, initSocket } from '$lib/utils/socket';
	import type { Socket } from 'socket.io-client';
	import { onDestroy, onMount } from 'svelte';
	import { SvelteMap } from 'svelte/reactivity';
	// Components
	import AssignPhase from '$lib/components/game/AssignPhase.svelte';
	import AttackedNotice from '$lib/components/game/AttackedNotice.svelte';
	import FinalResultPanel from '$lib/components/game/FinalResultPanel.svelte';
	import EndGameControl from '$lib/components/game/EndGameControl.svelte';
	import GameVoice from '$lib/components/game/GameVoice.svelte';
	import RematchPanel from '$lib/components/game/RematchPanel.svelte';
	import GameHeader from '$lib/components/game/GameHeader.svelte';
	import DiscussionPanel from '$lib/components/game/DiscussionPanel.svelte';
	import IdentifyPlayerPhase from '$lib/components/game/IdentifyPlayerPhase.svelte';
	import PhaseIndicator from '$lib/components/game/PhaseIndicator.svelte';
	import SkillPhase from '$lib/components/game/SkillPhase.svelte';
	import PlayerOrderDisplay from '$lib/components/player/PlayerOrderDisplay.svelte';
	import ActionSequence from '$lib/components/ui/ActionSequence.svelte';
	import ArtifactDisplay from '$lib/components/ui/ArtifactDisplay.svelte';
	import ConfirmModal from '$lib/components/ui/ConfirmModal.svelte';
	import VotingPanel from '$lib/components/ui/VotingPanel.svelte';
	import VotingResultPanel from '$lib/components/ui/VotingResultPanel.svelte';

	import type {
		ActionedPlayer,
		GameStatus,
		Player,
		PublishedVotingResult,
		User
	} from '$lib/types/game';

	const t = useI18n();

	// Game state
	const gameState = createGameState();
	const {
		players,
		beastHeads,
		actionedPlayers,
		currentActionPlayer,
		currentRound,
		roundPhase,
		isHost,
		publishedVotingResult,
		currentPlayerRole,
		skillActions,
		hasLoadedSkills,
		usedSkills,
		identifiedArtifacts,
		blockedArtifacts,
		failedIdentifications,
		identifiedPlayers,
		gamePhase,
		selectedBeastHead,
		performedActions,
		remainingSkills,
		hasActualSkills,
		finalResult,
		isGameFinished
	} = gameState;

	let currentUser: User | null = $state(null);
	let isLoading = $state(true);
	let updateInterval: number;
	let isActionHistoryOpen = $state(false);
	let gameService: GameService;
	let socket: Socket | null = null;
	let teammateInfo: { roleName: string; nickname: string; colorCode: string } | null = $state(null);
	/** 輪到自己時，因被攻擊而無法鑑定或使用技能的回合 */
	let attackedRound = $state<number | null>(null);
	/** 已經看過被攻擊提醒的輪次，每輪只提醒一次 */
	let attackedNoticeSeen = $state<number | null>(null);
	let showIdentifyConfirmModal = $state(false);
	let showStaleDataModal = $state(false);
	let pendingIdentifyBeastId: number | null = $state(null);
	let isIdentifying = $state(false);
	let actionAreaElement: HTMLDivElement | null = $state(null);
	let justUsedSkill = $state(false); // 防止使用技能後立即自動跳轉
	let onlineVotingEnabled = $state(false);
	let isPublic = $state(false);
	let isVoiceOpen = $state(false);
	let endGameControl: EndGameControl | null = $state(null);
	let isSyncPending = $state(false);
	let isResumingPausedGame = false;
	const roundStatusRequests = createLatestRequestTracker();
	let isDestroyed = false;
	const finalResultLoader = createFinalResultLoader({
		fetchResult: () => gameService.fetchFinalResult(),
		hasResult: () => $finalResult !== null,
		onResult: (result) =>
			applyFinalResult(result, (m) => m.game.alreadyFinished(result.winner), 'info')
	});

	// roomName 需要立即從 URL 參數初始化
	let roomName = $state($page.params.name || '');

	const discord = useRoomDiscord($page.params.name || '');
	const { inviteUrl: discordInviteUrl, canEdit: canEditDiscord } = discord;
	/** 私人房沒有連結時，只有房主看得到新增按鈕 */
	const voice = $derived(
		$discordInviteUrl || $canEditDiscord
			? {
					label: $discordInviteUrl ? $t.roomHeader.voice : $t.roomHeader.addVoice,
					onOpen: () => (isVoiceOpen = true)
				}
			: undefined
	);

	// 換房主後重讀連結與更換權限
	$effect(() => {
		if ($isHost !== $canEditDiscord && socket) void discord.load();
	});

	// 監聽 page 變化並更新 roomName
	$effect(() => {
		const newRoomName = $page.params.name || '';
		if (newRoomName !== roomName) {
			roomName = newRoomName;
			gameService = new GameService(newRoomName);
			socket?.emit('join-room', newRoomName);
		}
	});

	/** 有人開了新局，原房號已交給它；網址換成這一局的新名稱，重新整理後仍能看結果 */
	function followArchivedRoom(name: string) {
		if (isDestroyed || name === roomName) return;
		void goto(getRoomPath(name, 'finished'), {
			replaceState: true,
			noScroll: true,
			keepFocus: true
		});
	}

	// 使用 $derived 代替 $: 的計算值
	const currentPlayerIdentity = $derived(
		$players.find((player) => player.nickname === currentUser?.nickname)
	);
	const isMyTurn = $derived($currentActionPlayer?.id === currentPlayerIdentity?.id);
	const currentUserId = $derived(currentPlayerIdentity?.id);
	const assignablePlayers = $derived(
		$players.filter((player) => {
			if (player.id === $currentActionPlayer?.id) return false;
			const hasActed = $actionedPlayers.some((ap) => ap.id === player.id);
			return !hasActed;
		})
	);
	const attackablePlayers = $derived($players.filter((player) => player.id !== currentUserId));
	const leftRoomPlayers = $derived($players.filter((player) => player.roomPresence === 'left'));

	// Update gameStatus based on roundPhase
	let gameStatus = $derived($roundPhase === 'finished' ? 'finished' : 'playing');

	// 當進入技能或指派階段時，自動滾動到行動區域
	$effect(() => {
		if (
			$roundPhase === 'action' &&
			isMyTurn &&
			($gamePhase === 'skill' || $gamePhase === 'assign-next') &&
			actionAreaElement
		) {
			// 延遲一小段時間確保 DOM 已經渲染完成
			setTimeout(() => {
				actionAreaElement?.scrollIntoView({
					behavior: 'smooth',
					block: 'start'
				});
			}, 100);
		}
	});

	// 自動跳過鑑定階段：當玩家沒有鑑定能力時，直接進入技能階段
	$effect(() => {
		if (
			isMyTurn &&
			$gamePhase === 'identification' &&
			$skillActions &&
			$skillActions.checkArtifact === 0 &&
			$roundPhase === 'action'
		) {
			// 檢查是否有其他技能，如果有就進入技能階段，否則進入指派階段
			if ($hasActualSkills) {
				gamePhase.set('skill');
			} else {
				gamePhase.set('assign-next');
			}
		}
	});

	// 自動完成技能階段：當所有技能都用完時，自動進入指派階段
	$effect(() => {
		if (
			isMyTurn &&
			$gamePhase === 'skill' &&
			$skillActions &&
			$remainingSkills &&
			$roundPhase === 'action' &&
			!justUsedSkill // 剛使用完技能時不自動跳轉
		) {
			// 檢查是否所有技能都已用完
			const allSkillsUsed =
				$remainingSkills.checkPeople === 0 &&
				$remainingSkills.block === 0 &&
				$remainingSkills.attack === 0 &&
				$remainingSkills.swap === 0;

			if (allSkillsUsed) {
				gamePhase.set('assign-next');
				selectedBeastHead.set(null);
			}
		}
	});

	// ==================== Data Fetching ====================

	async function fetchArtifacts(): Promise<boolean> {
		const artifacts = await gameService.fetchArtifacts();
		if (artifacts.length === 0) return false;

		if (artifacts.length > 0) {
			// 私人鑑定結果不屬於 artifacts API，刷新結構資料時保留在
			// identifiedIsGenuine，避免與公開投票結果共用欄位。
			const currentHeads = $beastHeads;
			if (currentHeads.length > 0) {
				for (const artifact of artifacts) {
					if ($identifiedArtifacts.includes(artifact.id)) {
						const existing = currentHeads.find((b) => b.id === artifact.id);
						if (existing) {
							artifact.identifiedIsGenuine = existing.identifiedIsGenuine;
						}
					}
				}
			}
			beastHeads.set(artifacts);
		}
		return true;
	}

	async function fetchMyRole() {
		if ($hasLoadedSkills) return;

		const requestedRound = $currentRound;
		const {
			roleName,
			skillActions: skills,
			performedActions: actions,
			canAction: playerCanAction
		} = await gameService.fetchMyRole();

		// 等待期間已換回合：丟棄舊回合的行動紀錄，由後續同步重新載入。
		if (requestedRound !== $currentRound) return;

		if (roleName) {
			currentPlayerRole.set(roleName);
			// 獲取角色後，立即獲取隊友資訊
			await fetchTeammateInfo();
		}

		if (skills) {
			skillActions.set(skills);
			hasLoadedSkills.set(true);
		}

		if (actions && actions.length > 0) {
			performedActions.set(actions);
		}

		// 輪到自己但被攻擊：提醒一次並改說明文字，操作流程與平常相同，避免現場被旁人看出來
		if (playerCanAction === false && isMyTurn && $roundPhase === 'action') {
			attackedRound = $currentRound;
		}
	}

	async function updatePlayersAndRound(): Promise<boolean> {
		const data = await gameService.updatePlayersAndRound();
		if (!data) return false;

		if (data.currentRound) {
			const roundSync = gameState.syncRound(data.currentRound.round);
			if (roundSync === 'stale') return true;
			if (roundSync === 'advanced') {
				if (data.currentRound.phase === 'action') roundPhase.set('action');
				void fetchArtifacts();
			}
		}

		if (data.players) {
			players.set(data.players);
		}

		if (data.actionedPlayers && Array.isArray(data.actionedPlayers)) {
			const uniquePlayersMap = new SvelteMap<number, ActionedPlayer>();
			data.actionedPlayers.forEach((player: ActionedPlayer) => {
				uniquePlayersMap.set(player.id, player);
			});
			actionedPlayers.set(Array.from(uniquePlayersMap.values()));
		} else {
			actionedPlayers.set([]);
		}

		currentActionPlayer.set(data.currentActionPlayer || null);

		if (isMyTurn && !$hasLoadedSkills) {
			await fetchMyRole();
		}
		return true;
	}

	async function resumePausedGameIfReady(roomPlayers: Player[]) {
		if (
			isResumingPausedGame ||
			roomPlayers.length === 0 ||
			roomPlayers.some((p) => p.roomPresence === 'left')
		) {
			return;
		}

		isResumingPausedGame = true;
		try {
			const response = await fetch(`/api/room/${encodeURIComponent(roomName)}/resume-paused-game`, {
				method: 'POST',
				credentials: 'include'
			});
			if (!response.ok) return;

			const data = await response.json();
			if (data.completed && data.votingResult) {
				applyPublishedVotingResult(data.votingResult);
			}
		} catch (error) {
			console.error('[resume-paused-game] 恢復暫停遊戲失敗:', error);
		} finally {
			isResumingPausedGame = false;
		}
	}

	let hasLeftEndedGame = false;

	/** 這局被提前結束，所有人回首頁；事件、載入與同步都可能發現，只處理一次 */
	function leaveEndedGame() {
		if (hasLeftEndedGame || isDestroyed) return;
		hasLeftEndedGame = true;
		clearInterval(updateInterval);
		discord.dispose();
		// 公開局的說明顯示在首頁的列表
		if (!isPublic) addNotification((m) => m.lobby.roomClosed, 'warning');
		void goto(isPublic ? '/?ended=1' : '/', { replaceState: true, invalidateAll: true });
	}

	async function fetchRoundStatus(): Promise<boolean> {
		const requestSequence = roundStatusRequests.start();
		// 如果遊戲已結束，不再更新狀態；明細尚未取得時由輪詢重試
		if ($isGameFinished) {
			void finalResultLoader.load();
			return true;
		}

		try {
			const data = await gameService.fetchRoundStatus();
			if (!roundStatusRequests.isLatest(requestSequence)) return true;
			isSyncPending = !data;
			if (!data) {
				console.warn('[fetchRoundStatus] API 返回空數據，跳過更新');
				return false;
			}

			if (data.phase === 'terminated') {
				leaveEndedGame();
				return true;
			}

			// 換回合會清除公開結果，必須先於 votingResult 寫入。
			if (data.round) {
				const roundSync = gameState.syncRound(data.round);
				if (roundSync === 'stale') return true;
				if (roundSync === 'advanced') void fetchArtifacts();
			}

			// 公開結果必須先於 result phase 寫入，避免面板以舊資料渲染。
			if (data.votingResult) {
				publishedVotingResult.set(data.votingResult);
			} else if (data.phase !== 'result') {
				publishedVotingResult.set(null);
			}

			if (data.phase) {
				roundPhase.set(data.phase);
				// 如果 API 返回 finished，設置遊戲結束標記
				if (data.phase === 'finished') {
					isGameFinished.set(true);
					void finalResultLoader.load();
				}
			}
			if (data.isHost !== undefined) {
				isHost.set(data.isHost);
			}
			return true;
		} catch (error) {
			// 捕獲錯誤但不阻止遊戲載入
			if (roundStatusRequests.isLatest(requestSequence)) isSyncPending = true;
			console.error('[fetchRoundStatus] 獲取回合狀態失敗:', error);
			return false;
		}
	}

	// 完賽事件與明細讀取可能先後抵達，只採用並通知第一份。
	function applyFinalResult(
		result: NonNullable<typeof $finalResult>,
		message: (m: Messages) => string,
		type: 'success' | 'info'
	) {
		if (isDestroyed || $finalResult) return;
		roundStatusRequests.invalidate();
		finalResult.set(result);
		roundPhase.set('finished');
		isGameFinished.set(true);
		addNotification(message, type, 5000);
	}

	function applyPublishedVotingResult(result: PublishedVotingResult) {
		if (result.round < $currentRound) return;
		roundStatusRequests.invalidate();
		gameState.syncRound(result.round);
		publishedVotingResult.set(result);
		roundPhase.set('result');
	}

	async function fetchTeammateInfo() {
		try {
			const response = await fetch(`/api/room/${encodeURIComponent(roomName)}/teammate-info`, {
				credentials: 'include'
			});

			if (response.ok) {
				const data = await response.json();

				if (data.success && data.hasTeammate && data.teammate) {
					teammateInfo = data.teammate;
				}
			}
		} catch (error) {
			console.error('獲取隊友信息錯誤:', error);
		}
	}

	// ==================== State Restoration ====================

	function restoreUsedSkills() {
		if ($performedActions.length === 0) return;

		usedSkills.set({
			checkArtifact: 0,
			checkPeople: 0,
			block: 0,
			attack: 0,
			swap: 0
		});

		identifiedPlayers.set([]);

		$performedActions.forEach((action) => {
			switch (action.type) {
				case 'identify_artifact':
					usedSkills.update((s) => ({ ...s, checkArtifact: s.checkArtifact + 1 }));
					break;
				case 'identify_player':
					usedSkills.update((s) => ({ ...s, checkPeople: s.checkPeople + 1 }));
					if (!action.data.blocked && action.data.camp) {
						identifiedPlayers.update((list) => [
							...list,
							{
								playerId: action.data.targetPlayerId as number,
								nickname: action.data.targetPlayerNickname as string,
								camp: action.data.camp as string
							}
						]);
					}
					break;
				case 'block_artifact':
					usedSkills.update((s) => ({ ...s, block: s.block + 1 }));
					break;
				case 'attack_player':
					usedSkills.update((s) => ({ ...s, attack: s.attack + 1 }));
					break;
				case 'swap_artifacts':
					usedSkills.update((s) => ({ ...s, swap: s.swap + 1 }));
					break;
			}
		});
	}

	function restoreIdentifiedState() {
		const hasUsedSkills = $performedActions.some(
			(action) =>
				action.type === 'identify_player' ||
				action.type === 'block_artifact' ||
				action.type === 'attack_player' ||
				action.type === 'swap_artifacts'
		);

		const identifyActions = $performedActions.filter(
			(action) => action.type === 'identify_artifact'
		);

		// 恢復封鎖的獸首
		const blockActions = $performedActions.filter((action) => action.type === 'block_artifact');
		if (blockActions.length > 0 && $beastHeads.length > 0) {
			blockActions.forEach((blockAction) => {
				if (blockAction.data && blockAction.data.artifactId) {
					const artifactId = blockAction.data.artifactId as number;
					if (!$blockedArtifacts.includes(artifactId)) {
						blockedArtifacts.update((list) => [...list, artifactId]);
					}
				}
			});
		}

		if (identifyActions.length > 0 && $beastHeads.length > 0) {
			identifyActions.forEach((identifyAction) => {
				if (identifyAction.data) {
					const artifactName = (identifyAction.data.artifactName as string)?.replace('首', '');
					const identifiedBeast = $beastHeads.find((b) => b.animal === artifactName);

					if (identifiedBeast) {
						const isBlocked = identifyAction.data.blocked === true;

						if (isBlocked) {
							if (!$failedIdentifications.includes(identifiedBeast.id)) {
								failedIdentifications.update((list) => [...list, identifiedBeast.id]);
							}
						} else {
							if (!$identifiedArtifacts.includes(identifiedBeast.id)) {
								identifiedArtifacts.update((list) => [...list, identifiedBeast.id]);

								beastHeads.update((heads) => {
									const index = heads.findIndex((b) => b.id === identifiedBeast.id);
									if (index !== -1) {
										heads[index] = {
											...heads[index],
											identifiedIsGenuine: identifyAction.data.result as boolean
										};
									}
									return [...heads];
								});
							}
						}
					}
				}
			});
		}

		// 根據後端的 roundPhase 來判斷，而不是自己推測
		// 如果不是在 action 階段，不需要設置 gamePhase
		if ($roundPhase !== 'action') {
			return;
		}

		// 只有在 action 階段且 skillActions 已加載的情況下才設置遊戲階段
		if (!$skillActions) {
			// skillActions 尚未加載，不設置 gamePhase，等待後續更新
			return;
		}

		// 檢查是否還有剩餘的鑑定次數
		const hasRemainingIdentifications =
			$skillActions.checkArtifact > 0 && $usedSkills.checkArtifact < $skillActions.checkArtifact;

		// 優先判斷鑑定階段：如果還有鑑定次數，保持在 identification 階段
		if (hasRemainingIdentifications) {
			// 保持在 identification 階段，不設置 gamePhase
			return;
		}

		// 只有在是我的回合時才設置階段和顯示通知
		if (!isMyTurn) {
			return;
		}

		// 鑑定次數用完後，根據其他技能使用情況決定階段
		if (hasUsedSkills) {
			gamePhase.set('assign-next');
		} else if (identifyActions.length > 0) {
			// 已完成鑑定但沒有其他技能使用記錄
			if ($hasActualSkills) {
				gamePhase.set('skill');
			} else {
				gamePhase.set('assign-next');
			}
		} else if ($skillActions.checkArtifact === 0) {
			// 沒有鑑定能力，直接進入技能階段
			gamePhase.set('skill');
		}
	}

	// ==================== Game Actions ====================

	function openIdentifyConfirm(beastId: number) {
		if (!isMyTurn || $gamePhase !== 'identification') return;
		if (!$skillActions || $skillActions.checkArtifact === 0) {
			addNotification((m) => m.artifacts.roleCannotIdentify, 'error');
			return;
		}

		if ($usedSkills.checkArtifact >= $skillActions.checkArtifact) {
			addNotification((m) => m.game.noIdentificationsLeft, 'warning');
			return;
		}

		const beast = $beastHeads.find((b) => b.id === beastId);
		if (!beast || $blockedArtifacts.includes(beastId)) {
			addNotification((m) => m.game.artifactUnavailable, 'error');
			return;
		}

		// 檢查獸首回合是否與當前回合一致
		if (beast.round && beast.round !== $currentRound) {
			showStaleDataModal = true;
			return;
		}

		pendingIdentifyBeastId = beastId;
		showIdentifyConfirmModal = true;
	}

	async function confirmIdentifyBeastHead() {
		if (pendingIdentifyBeastId === null) return;

		const beastId = pendingIdentifyBeastId;
		const beast = $beastHeads.find((b) => b.id === beastId);
		if (!beast) return;

		isIdentifying = true;

		try {
			const { ok, data } = await gameService.identifyArtifact(`${beast.animal}首`);

			if (ok) {
				identifiedArtifacts.update((list) => [...list, beastId]);
				usedSkills.update((s) => ({ ...s, checkArtifact: s.checkArtifact + 1 }));

				beastHeads.update((heads) => {
					const index = heads.findIndex((b) => b.id === beastId);
					if (index !== -1 && data.result) {
						heads[index] = {
							...heads[index],
							identifiedIsGenuine: data.result.isGenuine
						};
					}
					return [...heads];
				});

				// 記錄鑑定行動到 performedActions，確保頁面恢復時能保留正確的鑑定結果
				performedActions.update((list) => [
					...list,
					{
						type: 'identify_artifact',
						data: {
							artifactName: `${beast.animal}首`,
							artifactId: beastId,
							result: data.result.isGenuine
						}
					}
				]);

				addNotification(
					(m) =>
						m.game.identified(
							m.common.artifactName(beast.animal),
							data.result.isGenuine ? m.common.genuine : m.common.fake
						),
					data.result.isGenuine ? 'success' : 'info',
					4000
				);

				if ($skillActions && $usedSkills.checkArtifact >= $skillActions.checkArtifact) {
					setTimeout(() => {
						if (!$hasActualSkills) {
							gamePhase.set('assign-next');
							updatePlayersAndRound();
						} else {
							gamePhase.set('skill');
						}
					}, 1500);
				}
			} else {
				failedIdentifications.update((list) => [...list, beastId]);
				usedSkills.update((s) => ({ ...s, checkArtifact: s.checkArtifact + 1 }));

				// 記錄被封鎖的鑑定行動
				performedActions.update((list) => [
					...list,
					{
						type: 'identify_artifact',
						data: {
							artifactName: `${beast.animal}首`,
							artifactId: beastId,
							blocked: true
						}
					}
				]);

				addNotification(
					(m) => m.game.unableToIdentify(m.common.artifactName(beast.animal)),
					'warning',
					3000
				);

				if ($skillActions && $usedSkills.checkArtifact >= $skillActions.checkArtifact) {
					setTimeout(() => {
						if (!$hasActualSkills) {
							gamePhase.set('assign-next');
							updatePlayersAndRound();
						} else {
							gamePhase.set('skill');
						}
					}, 1500);
				}
			}
		} catch (error) {
			console.error('鑑定獸首錯誤:', error);
			addNotification((m) => m.game.identifyNetworkError, 'error');
		} finally {
			showIdentifyConfirmModal = false;
			pendingIdentifyBeastId = null;
			isIdentifying = false;
		}
	}

	function closeIdentifyConfirmModal() {
		showIdentifyConfirmModal = false;
		pendingIdentifyBeastId = null;
		isIdentifying = false;
	}

	function handleRefreshPage() {
		window.location.reload();
	}

	// 處理鑑定玩家後的自動跳轉邏輯
	function handlePostIdentifyTransition(hasRemainingCheckPeople: boolean, delayMs: number = 3000) {
		justUsedSkill = true;

		if (!hasRemainingCheckPeople) {
			// 如果鑑人次數用完，延遲後再檢查是否需要跳轉到指派階段
			setTimeout(() => {
				justUsedSkill = false;
				if ($remainingSkills) {
					const hasOtherSkills =
						$remainingSkills.block > 0 || $remainingSkills.attack > 0 || $remainingSkills.swap > 0;

					if (!hasOtherSkills) {
						gamePhase.set('assign-next');
					}
				}
			}, delayMs);
		} else {
			// 還有鑑人次數，稍後重置標記即可
			setTimeout(() => {
				justUsedSkill = false;
			}, 1500);
		}
	}

	/** 伺服器以 good／bad 表示陣營，顯示時轉成名稱。 */
	function campText(m: Messages, camp: string): string {
		if (camp === 'good') return m.common.camps.good;
		if (camp === 'bad') return m.common.camps.bad;
		return camp;
	}

	async function checkPlayer(playerId: number | string) {
		if (!$remainingSkills || $remainingSkills.checkPeople <= 0) {
			addNotification((m) => m.game.noPlayerChecksLeft, 'error');
			return;
		}

		const targetPlayer = $players.find((p) => p.id === playerId);
		if (!targetPlayer) return;

		const alreadyIdentified = $identifiedPlayers.find((ip) => ip.playerId === playerId);
		if (alreadyIdentified) {
			addNotification(
				(m) => m.game.alreadyIdentified(targetPlayer.nickname, campText(m, alreadyIdentified.camp)),
				'info',
				4000
			);
			return;
		}

		try {
			const { ok, data } = await gameService.identifyPlayer(Number(playerId));

			if (ok) {
				usedSkills.update((s) => ({ ...s, checkPeople: s.checkPeople + 1 }));

				identifiedPlayers.update((list) => [
					...list,
					{
						playerId: data.result.targetPlayerId,
						nickname: data.result.targetPlayerNickname,
						camp: data.result.camp
					}
				]);

				performedActions.update((list) => [
					...list,
					{
						type: 'identify_player',
						data: {
							targetPlayerId: playerId,
							targetPlayerNickname: targetPlayer.nickname,
							camp: data.result.camp
						}
					}
				]);

				addNotification(
					(m) => m.game.identifiedPlayer(targetPlayer.nickname, campText(m, data.result.camp)),
					data.result.camp === 'good' ? 'success' : 'warning',
					5000
				);

				// 處理後續跳轉邏輯
				const hasRemainingCheckPeople = $remainingSkills && $remainingSkills.checkPeople > 0;
				handlePostIdentifyTransition(hasRemainingCheckPeople, 3000);
			} else if (data.blocked) {
				usedSkills.update((s) => ({ ...s, checkPeople: s.checkPeople + 1 }));
				addNotification(
					data.message || ((m: Messages) => m.game.playerUnavailable),
					'warning',
					3000
				);

				performedActions.update((list) => [
					...list,
					{
						type: 'identify_player',
						data: {
							targetPlayerId: playerId,
							targetPlayerNickname: targetPlayer.nickname,
							blocked: true
						}
					}
				]);

				// 被封鎖的情況也使用相同的跳轉邏輯，但延遲較短
				const hasRemainingCheckPeople = $remainingSkills && $remainingSkills.checkPeople > 0;
				handlePostIdentifyTransition(hasRemainingCheckPeople, 2000);
			} else {
				addNotification(data.message || ((m: Messages) => m.game.identifyPlayerFailed), 'error');
			}
		} catch (error) {
			console.error('鑑定玩家錯誤:', error);
			addNotification((m) => m.game.identifyPlayerNetworkError, 'error');
		}
	}

	async function blockArtifact(beastId: number) {
		if (!$remainingSkills || $remainingSkills.block <= 0) {
			addNotification((m) => m.game.noBlocksLeft, 'error');
			return;
		}

		const beast = $beastHeads.find((b) => b.id === beastId);
		if (!beast) return;

		try {
			const { ok, data } = await gameService.blockArtifact(beastId);

			if (ok) {
				blockedArtifacts.update((list) => [...list, beastId]);
				usedSkills.update((s) => ({ ...s, block: s.block + 1 }));
				addNotification(
					data.message || ((m: Messages) => m.game.blocked(m.common.artifactName(beast.animal))),
					'success'
				);

				performedActions.update((list) => [
					...list,
					{
						type: 'block_artifact',
						data: { artifactId: beastId, artifactName: `${beast.animal}首` }
					}
				]);

				await fetchArtifacts();
			} else {
				addNotification(data.message || ((m: Messages) => m.game.blockFailed), 'error');
			}
		} catch (error) {
			console.error('封鎖獸首錯誤:', error);
			addNotification((m) => m.game.blockNetworkError, 'error');
		}
	}

	async function attackPlayer(playerId: number | string) {
		if (!$remainingSkills || $remainingSkills.attack <= 0) {
			addNotification((m) => m.game.noAttacksLeft, 'error');
			return;
		}

		const targetPlayer = $players.find((p) => p.id === playerId);
		if (!targetPlayer) return;

		try {
			const { ok, data } = await gameService.attackPlayer(Number(playerId));

			if (ok) {
				usedSkills.update((s) => ({ ...s, attack: s.attack + 1 }));
				addNotification(
					data.message || ((m: Messages) => m.game.attacked(targetPlayer.nickname)),
					'success'
				);

				performedActions.update((list) => [
					...list,
					{
						type: 'attack_player',
						data: {
							targetPlayerId: playerId,
							targetPlayerNickname: targetPlayer.nickname,
							blockedRound: data.blockedRound
						}
					}
				]);
			} else {
				addNotification(data.message || ((m: Messages) => m.game.attackFailed), 'error');
			}
		} catch (error) {
			console.error('攻擊玩家錯誤:', error);
			addNotification((m) => m.game.attackNetworkError, 'error');
		}
	}

	async function swapArtifact() {
		if (!$remainingSkills || $remainingSkills.swap <= 0) {
			addNotification((m) => m.game.noSwapsLeft, 'error');
			return;
		}

		try {
			const { ok, data } = await gameService.swapArtifacts();

			if (ok) {
				usedSkills.update((s) => ({ ...s, swap: s.swap + 1 }));
				addNotification(data.message || ((m: Messages) => m.game.swapped), 'success');

				performedActions.update((list) => [
					...list,
					{
						type: 'swap_artifacts',
						data: { swappedArtifacts: data.swappedArtifacts }
					}
				]);
			} else {
				addNotification(data.message || ((m: Messages) => m.game.swapFailed), 'error');
			}
		} catch (error) {
			console.error('交換真偽錯誤:', error);
			addNotification((m) => m.game.swapNetworkError, 'error');
		}
	}

	async function finishSkillPhase() {
		gamePhase.set('assign-next');
		selectedBeastHead.set(null);
		await updatePlayersAndRound();
	}

	async function assignNextPlayer(playerId: number | string) {
		if (!isMyTurn || $gamePhase !== 'assign-next') return;

		const nextPlayer = $players.find((p) => p.id === playerId);
		if (!nextPlayer) return;

		try {
			const { ok, data } = await gameService.assignNextPlayer(Number(playerId));

			if (ok) {
				addNotification((m) => m.game.assigned(nextPlayer.nickname), 'success');
				gameState.resetSkillsForNewTurn();
				await updatePlayersAndRound();
			} else {
				addNotification(data.message || ((m: Messages) => m.game.assignFailed), 'error');
			}
		} catch (error) {
			console.error('指派下一位玩家錯誤:', error);
			addNotification((m) => m.game.assignNetworkError, 'error');
		}
	}

	async function enterDiscussion() {
		try {
			const { ok, data } = await gameService.startDiscussion();

			if (ok) {
				addNotification((m) => m.game.discussionStarted, 'success');
				roundPhase.set('discussion');
				await fetchRoundStatus();
			} else {
				addNotification(data.message || ((m: Messages) => m.game.discussionFailed), 'error');
			}
		} catch (error) {
			console.error('進入討論階段錯誤:', error);
			addNotification((m) => m.game.discussionNetworkError, 'error');
		}
	}

	async function startVoting() {
		try {
			const { ok, data } = await gameService.startVoting();

			if (ok) {
				addNotification((m) => m.game.votingStarted, 'success');
				roundPhase.set('voting');
			} else {
				addNotification(data.message || ((m: Messages) => m.game.votingFailed), 'error');
			}
		} catch (error) {
			console.error('開始投票錯誤:', error);
			addNotification((m) => m.game.votingNetworkError, 'error');
		}
	}

	// ==================== Lifecycle ====================

	onMount(async () => {
		// 立即初始化 gameService
		gameService = new GameService(roomName);

		// 檢查用戶是否已登入（使用 Lucia session cookie 驗證）

		try {
			const userResponse = await fetch('/api/user/profile', {
				credentials: 'include'
			});

			if (userResponse.ok) {
				currentUser = await userResponse.json();
			} else {
				goto('/auth/login', { invalidateAll: true });
				return;
			}

			const roomResponse = await fetch(`/api/room/${encodeURIComponent(roomName)}`, {
				credentials: 'include'
			});

			if (roomResponse.ok) {
				const roomData = await roomResponse.json();
				const currentGameStatus: GameStatus = roomData.game?.status || 'playing';
				onlineVotingEnabled = Boolean(roomData.game?.onlineVotingEnabled);
				isPublic = Boolean(roomData.game?.isPublic);

				if (currentGameStatus === 'terminated') {
					leaveEndedGame();
					return;
				}

				// 如果遊戲狀態是 waiting 或 selecting，導向到 lobby 頁面
				if (isLobbyStatus(currentGameStatus)) {
					goto(getRoomPath(roomName, currentGameStatus), { replaceState: true });
					return;
				}

				// 如果遊戲已結束，獲取最終結果並顯示
				if (currentGameStatus === 'finished') {
					roundPhase.set('finished');
					isGameFinished.set(true);
					await finalResultLoader.load();
					await fetchTeammateInfo();
				} else {
					// 遊戲進行中，正常載入遊戲資料
					// 首先獲取回合狀態，確保 roundPhase 被正確設置
					await fetchRoundStatus();
					// 然後更新玩家和回合資料（可能會觸發 fetchMyRole）
					await updatePlayersAndRound();
					await fetchArtifacts();
					await fetchTeammateInfo();

					// 確保在恢復狀態之前先獲取角色信息（即使不是玩家回合也要獲取）
					if (!$hasLoadedSkills) {
						await fetchMyRole();
					}

					restoreUsedSkills();
					restoreIdentifiedState();
				}

				// Initialize socket connection
				try {
					console.log('[socket] 初始化 socket 連接...');
					socket = initSocket();

					// Join the game room
					console.log(`[socket] 加入房間: ${roomName}`);
					socket.emit('join-room', roomName);
					if (currentGameStatus === 'playing') discord.start(socket);
					socket.on('game-force-ended', leaveEndedGame);

					// connect 在首次連線與每次重連都會觸發。
					socket.on('connect', async () => {
						console.log('[socket] Socket 已連線');
						socket!.emit('join-room', roomName);
						void endGameControl?.refresh();
						if ($finalResult) return;
						await fetchRoundStatus();

						await fetchArtifacts();
						await updatePlayersAndRound();
						restoreIdentifiedState();
					});

					// 監聽房間加入成功事件
					socket.on('room-update', (data: { players?: Player[] }) => {
						console.log('[socket] 收到 room-update 事件，確認已成功加入房間');
						if (data.players) {
							const mergedPlayers = mergeRoomPresence($players, data.players);
							players.set(mergedPlayers);
							void resumePausedGameIfReady(mergedPlayers);
						}
					});

					socket.on('player-left-room', async () => {
						await updatePlayersAndRound();
					});

					socket.on('error', (error) => {
						console.error('[socket] Socket 錯誤:', error);
					});

					socket.on('disconnect', (reason) => {
						console.log('[socket] Socket 斷線:', reason);
					});

					// Listen for voting-completed event
					socket.on('voting-completed', async (data) => {
						console.log('[voting-completed] 收到投票完成事件:', data);
						addNotification((m) => m.game.resultPublished, 'info', 3000);

						if (data.votingResult) {
							applyPublishedVotingResult(data.votingResult);
						}

						// Refresh artifacts to get voting results
						console.log('[voting-completed] 刷新獸首資料...');
						await fetchRoundStatus();
						await fetchArtifacts();
						console.log('[voting-completed] 數據刷新完成');
					});

					// Listen for round-started event
					socket.on('round-started', async (data) => {
						addNotification((m) => m.game.roundStarted(data.round), 'success', 3000);

						// 新回合會清除舊狀態；輪詢已先同步時不重複清除，避免蓋掉剛使用的技能
						if (gameState.syncRound(data.round) === 'stale') return;

						roundStatusRequests.invalidate();
						roundPhase.set('action');

						// Refresh all game data
						await fetchArtifacts();
						await updatePlayersAndRound();
						await fetchRoundStatus();
						await fetchMyRole();
					});

					// Listen for player-assigned event (when a new player is assigned to act)
					socket.on('player-assigned', async () => {
						// Refresh player data to check if it's my turn
						await updatePlayersAndRound();

						// Check if it's my turn now
						const myPlayer = $players.find((p) => p.nickname === currentUser?.nickname);
						const isNowMyTurn = $currentActionPlayer?.id === myPlayer?.id;

						if (isNowMyTurn) {
							// Refresh artifacts to ensure we have the latest round's data
							await fetchArtifacts();

							// Fetch role info to check canAction status
							const roleData = await gameService.fetchMyRole();

							if (roleData.canAction === false && $roundPhase === 'action') {
								attackedRound = $currentRound;
							}

							// Update skill actions if available
							if (roleData.skillActions) {
								skillActions.set(roleData.skillActions);
								hasLoadedSkills.set(true);
							}

							if (roleData.performedActions && roleData.performedActions.length > 0) {
								performedActions.set(roleData.performedActions);
							}
						}
					});

					// Listen for enter-identification-phase event
					socket.on('enter-identification-phase', async (data) => {
						addNotification(
							data.message || ((m: Messages) => m.game.identificationStarted),
							'info',
							4000
						);

						// Update phase
						roundPhase.set('identification');

						// Refresh data
						await fetchRoundStatus();
					});

					// Listen for identification-completed event
					socket.on('identification-completed', async (data) => {
						applyFinalResult(data, (m) => m.game.finished(data.winner), 'success');
					});

					// Listen for game-finished event
					socket.on('game-finished', async (data) => {
						applyFinalResult(data, (m) => m.game.finished(data.winner), 'success');
					});

					socket.on('rematch-created', (data: { roomName: string }) => {
						followArchivedRoom(data.roomName);
					});
				} catch (socketError) {
					console.error('Socket 初始化錯誤:', socketError);
					// 不要因為 socket 錯誤而阻止遊戲載入
				}

				updateInterval = window.setInterval(() => {
					// 結果已經到齊，之後只需要由 RematchPanel 查詢有沒有新局
					if ($finalResult) return;
					// 斷線時讀取會失敗，下一次輪詢會再試
					updatePlayersAndRound().catch((error) => console.warn('更新玩家狀態失敗:', error));
					fetchRoundStatus();
					// 移除 fetchArtifacts() - 獸首資料只在特定事件時更新，不需要輪詢
				}, 3000);
			} else {
				const archivedRoom = roomResponse.status === 403 ? await findArchivedRoom(roomName) : null;
				if (archivedRoom) {
					window.location.replace(getRoomPath(archivedRoom, 'finished'));
					return;
				}
				const error = await roomResponse.json().catch(() => ({ message: '' }));
				addNotification(error.message || ((m: Messages) => m.game.roomLoadFailed), 'error');
				setTimeout(() => {
					window.location.href = '/';
				}, 2000);
				return;
			}
		} catch (error) {
			console.error('載入遊戲錯誤:', error);
			addNotification((m) => m.game.loadNetworkError, 'error');
			setTimeout(() => {
				window.location.href = '/';
			}, 2000);
		} finally {
			isLoading = false;
		}
	});

	onDestroy(() => {
		isDestroyed = true;
		if (updateInterval) {
			clearInterval(updateInterval);
		}
		discord.dispose();
		if (socket) {
			disconnectSocket();
		}
		// 移除可見性變化監聽器
		if (typeof document !== 'undefined') {
			document.removeEventListener('visibilitychange', handleVisibilityChange);
		}
	});

	// 處理頁面可見性變化（當應用程式切換到背景或前景時）
	async function handleVisibilityChange() {
		if (document.visibilityState === 'visible') {
			// 檢查 socket 連線狀態
			if (socket && !socket.connected) {
				socket.connect();
			}
			if ($finalResult) return;

			// 重新獲取所有數據以確保同步
			await fetchRoundStatus();

			await fetchArtifacts();
			await updatePlayersAndRound();
			await fetchMyRole();

			// 重新套用鑑定狀態，避免 fetchArtifacts 覆蓋交換後的鑑定結果
			restoreIdentifiedState();
		}
	}

	// 在 onMount 中註冊可見性變化監聯器
	$effect(() => {
		if (typeof document !== 'undefined' && !isLoading) {
			document.addEventListener('visibilitychange', handleVisibilityChange);
		}
	});
</script>

{#if isLoading}
	<div class="loading-container">
		<div class="loading-spinner"></div>
		<p>{$t.game.loading}</p>
	</div>
{:else}
	<div class="game-container">
		<GameHeader
			{roomName}
			currentUserNickname={currentUser?.nickname}
			currentPlayerRole={$currentPlayerRole ?? currentPlayerIdentity?.roleName ?? null}
			currentPlayerColor={currentPlayerIdentity?.color}
			currentPlayerColorCode={currentPlayerIdentity?.colorCode}
			{teammateInfo}
			{gameStatus}
			voice={gameStatus === 'playing' ? voice : undefined}
			onOpenHistory={() => (isActionHistoryOpen = true)}
		/>

		{#if isPublic && gameStatus === 'playing'}
			<EndGameControl bind:this={endGameControl} {roomName} onended={leaveEndedGame} />
		{/if}

		{#if currentUser}
			<DiscussionPanel
				{roomName}
				userId={currentUser.id}
				currentRound={$currentRound}
				phase={$roundPhase}
			/>
		{/if}

		{#if isSyncPending && !$isGameFinished}
			<div class="left-room-status" role="status" aria-live="polite">
				<span class="left-room-status-icon" aria-hidden="true">○</span>
				<span>{$t.game.waitingForSync}</span>
			</div>
		{/if}

		{#if leftRoomPlayers.length > 0 && $roundPhase !== 'finished'}
			<div class="left-room-status" role="status" aria-live="polite">
				<span class="left-room-status-icon" aria-hidden="true">○</span>
				<span>
					{#each leftRoomPlayers as player, index (player.id)}
						{#if index > 0}{$t.game.nameSeparator}{/if}{player.nickname}
					{/each}
					{$t.game.leftRoom}
				</span>
			</div>
		{/if}

		{#if !['identification', 'finished', 'discussion', 'voting', 'result'].includes($roundPhase)}
			<PlayerOrderDisplay
				currentActionPlayer={$currentActionPlayer}
				actionedPlayers={$actionedPlayers}
			/>
		{/if}

		<!-- 等待提示區域 - 放在行動順序和獸首之間 -->
		{#if $roundPhase === 'action' && !isMyTurn}
			<div class="waiting-area">
				<div class="waiting-card">
					<div class="waiting-icon">
						<svg
							xmlns="http://www.w3.org/2000/svg"
							width="32"
							height="32"
							viewBox="0 0 24 24"
							stroke="currentColor"
							stroke-width="2"
							stroke-linecap="round"
							stroke-linejoin="round"
							class="waiting-spinner"
						>
							<path d="M21 12a9 9 0 1 1-6.219-8.56" />
						</svg>
					</div>
					<p class="waiting-text">
						{#if $currentActionPlayer}
							{$t.game.waitingForPlayer.before}
							<span class="highlight-player">{$currentActionPlayer.nickname}</span>
							{$t.game.waitingForPlayer.after}
						{:else}
							{$t.game.waitingForOthers}
						{/if}
					</p>
				</div>
			</div>
		{/if}

		<div class="game-main" class:pinned={$roundPhase === 'discussion' && $isHost}>
			<div class="game-content">
				{#if $roundPhase === 'action'}
					<PhaseIndicator {isMyTurn} gamePhase={$gamePhase} />
				{/if}

				{#if !['identification', 'finished', 'discussion'].includes($roundPhase) && !($roundPhase === 'voting' && onlineVotingEnabled)}
					<ArtifactDisplay
						beastHeads={$beastHeads}
						identifiedArtifacts={$identifiedArtifacts}
						failedIdentifications={$failedIdentifications}
						blockedArtifacts={$blockedArtifacts}
						selectedBeastHead={$selectedBeastHead}
						{isMyTurn}
						gamePhase={$gamePhase}
						canIdentify={$remainingSkills ? $remainingSkills.checkArtifact > 0 : false}
						canBlock={$remainingSkills ? $remainingSkills.block > 0 : false}
						showVotingResults={$roundPhase === 'voting' || $roundPhase === 'result'}
						currentRound={$currentRound}
						autoCollapse={$roundPhase === 'discussion' ||
							$roundPhase === 'voting' ||
							($roundPhase === 'action' &&
								isMyTurn &&
								($gamePhase === 'skill' || $gamePhase === 'assign-next') &&
								$currentPlayerRole !== '鄭國渠')}
						showIdentifyHint={$roundPhase === 'action' &&
							isMyTurn &&
							$gamePhase === 'identification'}
						remainingIdentifyCount={$skillActions && $usedSkills
							? $skillActions.checkArtifact - $usedSkills.checkArtifact
							: 0}
						hasIdentifySkill={$skillActions ? $skillActions.checkArtifact > 0 : false}
						isAttacked={isMyTurn && attackedRound === $currentRound}
						onBeastClick={(beastId) => {
							if (
								$gamePhase === 'identification' &&
								isMyTurn &&
								$remainingSkills &&
								$remainingSkills.checkArtifact > 0
							) {
								openIdentifyConfirm(beastId);
							} else if (
								$gamePhase === 'skill' &&
								isMyTurn &&
								$remainingSkills &&
								$remainingSkills.block > 0
							) {
								selectedBeastHead.set(beastId);
							}
						}}
					/>
				{/if}

				{#if $roundPhase === 'discussion'}
					{#if $isHost}
						<div class="discussion-host-actions">
							<button class="btn-gold start-voting-btn" onclick={startVoting}>
								<span>{$t.game.startVoting}</span><span class="voting-arrow">→</span>
							</button>
						</div>
					{:else}<p class="skills-description">{$t.game.waitForHost}</p>{/if}
				{:else if $roundPhase === 'voting'}
					<div class="action-area">
						<div class="action-content">
							<VotingPanel
								{roomName}
								beastHeads={$beastHeads}
								identifiedArtifacts={$identifiedArtifacts}
								failedIdentifications={$failedIdentifications}
								blockedArtifacts={$blockedArtifacts}
								isHost={$isHost}
								{onlineVotingEnabled}
								currentRound={$currentRound}
								onVotesSubmitted={(result) => {
									applyPublishedVotingResult(result);
									void fetchArtifacts();
								}}
							/>
						</div>
					</div>
				{:else if $roundPhase === 'result'}
					<VotingResultPanel
						{roomName}
						votingResult={$publishedVotingResult}
						isHost={$isHost}
						currentRound={$currentRound}
						onNextRound={async () => {
							roundStatusRequests.invalidate();
							roundPhase.set('action');
							gameState.resetForNewRound();
							await synchronizeNextRound({
								fetchArtifacts,
								updatePlayersAndRound,
								fetchRoundStatus
							});
						}}
					/>
				{:else if $roundPhase === 'identification'}
					<div class="action-area">
						<div class="action-content">
							<IdentifyPlayerPhase {roomName} players={$players} {currentUser} />
						</div>
					</div>
				{:else if $roundPhase === 'finished'}
					<div class="action-area">
						<div class="action-content">
							{#if $finalResult}
								<FinalResultPanel
									selfId={currentPlayerIdentity?.id}
									winner={$finalResult.winner}
									xuYuanScore={$finalResult.xuYuanScore}
									allArtifacts={$finalResult.allArtifacts}
									players={$finalResult.players}
									identificationResults={$finalResult.identificationResults}
								/>
								<RematchPanel
									{roomName}
									{isPublic}
									onjoined={(name) => goto(getRoomPath(name, 'waiting'), { invalidateAll: true })}
									onarchived={followArchivedRoom}
								/>
							{:else}
								<div class="loading-result">
									<div class="loading-spinner"></div>
									<p>{$t.game.loadingResult}</p>
								</div>
							{/if}
						</div>
					</div>
				{:else if isMyTurn && $gamePhase !== 'identification'}
					<div class="action-area" bind:this={actionAreaElement}>
						<div class="action-content">
							{#if $gamePhase === 'skill'}
								<SkillPhase
									players={$players}
									{currentUser}
									skillActions={$skillActions}
									usedSkills={$usedSkills}
									remainingSkills={$remainingSkills}
									identifiedPlayers={$identifiedPlayers}
									selectedBeastHead={$selectedBeastHead}
									beastHeads={$beastHeads}
									{attackablePlayers}
									onCheckPlayer={checkPlayer}
									onBlockArtifact={(beastId) => {
										blockArtifact(beastId);
										selectedBeastHead.set(null);
									}}
									onAttackPlayer={attackPlayer}
									onSwapArtifact={swapArtifact}
									onFinish={finishSkillPhase}
									isAttacked={attackedRound === $currentRound}
								/>
							{:else if $gamePhase === 'assign-next'}
								<AssignPhase
									players={$players}
									{assignablePlayers}
									onAssign={assignNextPlayer}
									onEnterDiscussion={enterDiscussion}
								/>
							{/if}
						</div>
					</div>
				{/if}
			</div>
		</div>
	</div>

	<GameVoice
		bind:open={isVoiceOpen}
		inviteUrl={$discordInviteUrl}
		canEdit={$canEditDiscord}
		{isPublic}
		onsave={discord.save}
	/>
	<ActionSequence {roomName} bind:isOpen={isActionHistoryOpen} />
	<AttackedNotice
		isOpen={isMyTurn &&
			$roundPhase === 'action' &&
			attackedRound === $currentRound &&
			attackedNoticeSeen !== $currentRound}
		onClose={() => (attackedNoticeSeen = $currentRound)}
	/>
	<ConfirmModal
		isOpen={showIdentifyConfirmModal}
		title={$t.game.confirmIdentifyTitle}
		message={pendingIdentifyBeastId !== null
			? $t.game.confirmIdentify(
					$t.common.artifactName(
						$beastHeads.find((b) => b.id === pendingIdentifyBeastId)?.animal ?? ''
					)
				)
			: $t.game.confirmIdentifyFallback}
		confirmText={$t.common.confirm}
		cancelText={$t.common.cancel}
		isProcessing={isIdentifying}
		onConfirm={confirmIdentifyBeastHead}
		onCancel={closeIdentifyConfirmModal}
	/>
	<ConfirmModal
		isOpen={showStaleDataModal}
		title={$t.game.staleTitle}
		message={$t.game.staleMessage}
		confirmText={$t.game.reload}
		cancelText={$t.common.cancel}
		onConfirm={handleRefreshPage}
		onCancel={() => {
			showStaleDataModal = false;
		}}
	/>
{/if}

<style>
	.loading-container {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		min-height: 50vh;
		gap: 1rem;
		position: relative;
		z-index: 1;
	}

	.loading-container p {
		color: hsl(var(--foreground));
		font-size: 1.125rem;
		font-weight: 600;
		margin: 0;
		text-shadow: 0 2px 4px rgba(0, 0, 0, 0.3);
	}

	.loading-spinner {
		width: 3rem;
		height: 3rem;
		border: 3px solid rgba(212, 175, 55, 0.3);
		border-top: 3px solid #d4af37;
		border-radius: 50%;
		animation: spin 1s linear infinite;
		box-shadow: 0 0 15px rgba(212, 175, 55, 0.4);
	}

	@keyframes spin {
		0% {
			transform: rotate(0deg);
		}
		100% {
			transform: rotate(360deg);
		}
	}

	.game-container {
		position: relative;
		z-index: 1;
		min-height: 100vh;
		min-height: 100svh;
		padding: 2rem;
		max-width: 1400px;
		margin: 0 auto;
	}

	.game-main {
		display: flex;
		flex-direction: column;
	}

	.left-room-status {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		margin: 0.75rem 0 1rem;
		padding: 0.6rem 0.9rem;
		border: 1px solid rgba(156, 163, 175, 0.32);
		border-radius: 0.65rem;
		background: rgba(156, 163, 175, 0.08);
		color: rgba(229, 231, 235, 0.78);
		font-size: 0.875rem;
		text-align: center;
	}

	.left-room-status-icon {
		color: rgba(156, 163, 175, 0.9);
		font-size: 1.2rem;
		line-height: 1;
	}

	.game-content {
		display: flex;
		flex-direction: column;
		gap: 1.5rem;
	}

	.action-area {
		background: rgba(255, 255, 255, 0.05);
		border: 2px solid rgba(212, 175, 55, 0.4);
		border-radius: calc(var(--radius) * 1.5);
		padding: 1.5rem;
		backdrop-filter: blur(15px);
		box-shadow:
			0 8px 32px rgba(0, 0, 0, 0.3),
			inset 0 1px 0 rgba(255, 255, 255, 0.05);
	}

	.action-content {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
	}

	.skills-description {
		color: hsl(var(--muted-foreground));
		font-size: 0.875rem;
		text-align: center;
		margin: 0;
	}

	.discussion-host-actions {
		display: flex;
		justify-content: center;
		padding: 1rem;
		width: 100%;
	}

	@keyframes hourglass-rotate {
		0%,
		100% {
			transform: rotate(0deg);
		}
		50% {
			transform: rotate(180deg);
		}
	}

	.waiting-text {
		color: hsl(var(--foreground));
		font-size: 1.125rem;
		font-weight: 600;
		text-align: center;
		margin: 0;
		letter-spacing: 0.02em;
		opacity: 0.9;
	}

	@keyframes dot-bounce {
		0%,
		80%,
		100% {
			transform: scale(1);
			opacity: 0.6;
		}
		40% {
			transform: scale(1.3);
			opacity: 1;
		}
	}

	.waiting-area {
		display: flex;
		justify-content: center;
		align-items: center;
		padding: 0;
		margin: 1.5rem 0;
		width: 100%;
	}

	.waiting-card {
		display: flex;
		flex-direction: row;
		align-items: center;
		justify-content: center;
		gap: 1rem;
		padding: 1.5rem 2rem;
		background: linear-gradient(135deg, rgba(255, 215, 0, 0.2), rgba(255, 165, 0, 0.15));
		border: 2px solid rgba(255, 215, 0, 0.4);
		border-radius: calc(var(--radius));
		backdrop-filter: blur(20px);
		box-shadow: 0 8px 32px rgba(255, 215, 0, 0.2);
		animation: pulse-border 2s ease-in-out infinite;
		width: 100%;
	}

	@keyframes pulse-border {
		0%,
		100% {
			border-color: rgba(255, 215, 0, 0.4);
			box-shadow: 0 8px 32px rgba(255, 215, 0, 0.2);
		}
		50% {
			border-color: rgba(255, 215, 0, 0.6);
			box-shadow:
				0 8px 32px rgba(255, 215, 0, 0.3),
				0 0 30px rgba(255, 215, 0, 0.2);
		}
	}

	.waiting-icon {
		display: flex;
		align-items: center;
		justify-content: center;
		color: #ffd700;
		flex-shrink: 0;
	}

	.waiting-spinner {
		animation: rotate 2s linear infinite;
		fill: none;
	}

	@keyframes rotate {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(360deg);
		}
	}

	.waiting-text {
		color: hsl(var(--foreground));
		font-size: 1.25rem;
		font-weight: 600;
		text-align: center;
		margin: 0;
		letter-spacing: 0.02em;
	}

	.highlight-player {
		color: #ffd700;
		font-weight: 700;
		text-shadow: 0 0 10px rgba(255, 215, 0, 0.5);
		overflow-wrap: anywhere;
	}

	@media (max-width: 768px) {
		.game-container {
			padding: 0.5rem 0.5rem;
		}

		.game-content {
			gap: 0.5rem;
		}

		/* 筆記很長，房主的「開始投票」固定在畫面底部，不必捲到最後 */
		.game-main.pinned {
			position: sticky;
			bottom: max(0.5rem, env(safe-area-inset-bottom));
			z-index: 5;
			pointer-events: none;
		}

		/* 與大廳底部的下一步相同，有底色才不會和後面的筆記疊在一起 */
		.discussion-host-actions {
			padding: 0.5rem;
			border: 1px solid var(--panel-border);
			border-radius: 16px;
			background: var(--panel-bg);
			box-shadow: 0 8px 32px #000000a0;
			pointer-events: auto;
		}

		.start-voting-btn {
			width: 100%;
		}

		.action-area {
			padding: 0.625rem;
		}

		.waiting-area {
			margin: 0.5rem 0;
		}

		.waiting-card {
			padding: 0.625rem 1rem;
			gap: 0.75rem;
		}

		.waiting-icon svg {
			width: 20px;
			height: 20px;
		}

		.waiting-text {
			font-size: 1rem;
		}
	}

	.loading-result {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 1rem;
		padding: 2rem;
		text-align: center;
	}

	.loading-result p {
		color: hsl(var(--foreground));
		font-size: 1.125rem;
		font-weight: 600;
		margin: 0;
		text-shadow: 0 2px 4px rgba(0, 0, 0, 0.3);
	}
</style>
