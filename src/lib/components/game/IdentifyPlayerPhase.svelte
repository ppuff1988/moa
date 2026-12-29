<script lang="ts">
	import { useI18n } from '$lib/i18n';
	import type { Messages } from '$lib/i18n/messages/zh-TW';
	import { addNotification } from '$lib/stores/notifications';
	import { createLatestRequestTracker } from '$lib/utils/latestRequest';
	import { getSocket } from '$lib/utils/socket';
	import type { IdentificationTarget } from '$lib/types/final-result';
	import { onDestroy, onMount } from 'svelte';
	import RoundRecap from '$lib/components/result/RoundRecap.svelte';
	import PlayerPicker from './PlayerPicker.svelte';

	const t = useI18n();

	interface Player {
		id: number | string;
		userId: number;
		nickname: string;
		colorCode?: string;
		roleName?: string | null;
		isHost?: boolean;
	}

	interface CurrentUser {
		id: number;
		nickname: string;
	}

	let {
		roomName,
		players = [],
		currentUser = null
	}: { roomName: string; players?: Player[]; currentUser?: CurrentUser | null } = $props();

	/** 各角色要找的對象；鄭國渠不投票 */
	const targetByRole: Record<string, IdentificationTarget> = {
		許愿: 'laoChaoFeng',
		黃煙煙: 'laoChaoFeng',
		方震: 'laoChaoFeng',
		木戶加奈: 'laoChaoFeng',
		姬云浮: 'laoChaoFeng',
		老朝奉: 'xuYuan',
		藥不然: 'fangZhen'
	};

	let selectedPlayerId = $state<number | null>(null);
	let loaded = $state(false);
	let hasVoted = $state(false);
	let votedCount = $state(0);
	let eligibleVoters = $state<number | null>(null);
	let allPlayersVoted = $state(false);
	let isSubmitting = $state(false);
	let isPublishing = $state(false);
	let phaseElement: HTMLElement;
	const statusRequests = createLatestRequestTracker();

	const currentPlayer = $derived(players.find((p) => p.userId === currentUser?.id));
	const isHost = $derived(currentPlayer?.isHost ?? false);
	const target = $derived(targetByRole[currentPlayer?.roleName ?? '']);
	const candidates = $derived(players.filter((p) => p.userId !== currentUser?.id));
	const totalEligibleVoters = $derived(eligibleVoters ?? players.length);
	const statusText = $derived.by(() => {
		if (allPlayersVoted)
			return isHost ? $t.identifyPhase.readyToPublish : $t.identifyPhase.waitingForHost;
		return target ? $t.identifyPhase.submittedWaiting : $t.identifyPhase.noVote;
	});

	// 獲取投票狀態
	const fetchVotingStatus = async () => {
		const requestSequence = statusRequests.start();
		try {
			const response = await fetch(
				`/api/room/${encodeURIComponent(roomName)}/identification-status`,
				{
					credentials: 'include'
				}
			);

			if (response.ok) {
				const data = await response.json();
				if (!statusRequests.isLatest(requestSequence)) return;
				votedCount = data.votedCount;
				eligibleVoters = data.totalEligibleVoters;
				hasVoted = data.hasVoted;
				allPlayersVoted = data.allVoted;
			}
		} catch (error) {
			console.error('獲取投票狀態錯誤:', error);
		} finally {
			// 讀到狀態前不顯示投票選項，避免重新整理時閃過已投過的畫面
			if (statusRequests.isLatest(requestSequence)) loaded = true;
		}
	};

	const submitIdentification = async () => {
		if (!target || selectedPlayerId === null || isSubmitting) return;
		isSubmitting = true;

		try {
			const response = await fetch(
				`/api/room/${encodeURIComponent(roomName)}/submit-identification`,
				{
					method: 'POST',
					credentials: 'include',
					headers: {
						'Content-Type': 'application/json'
					},
					body: JSON.stringify({ votes: { [target]: selectedPlayerId } })
				}
			);

			if (response.ok) {
				const data = await response.json();
				hasVoted = true;
				votedCount = data.votedCount;
				eligibleVoters = data.totalEligibleVoters;
				addNotification((m) => m.identifyPhase.submitted, 'success');
				void fetchVotingStatus();
			} else {
				const error = await response.json();
				addNotification(error.message || ((m: Messages) => m.identifyPhase.submitFailed), 'error');
			}
		} catch (error) {
			console.error('提交鑑人投票錯誤:', error);
			addNotification((m) => m.identifyPhase.submitNetworkError, 'error');
		} finally {
			isSubmitting = false;
		}
	};

	const publishResults = async () => {
		isPublishing = true;

		try {
			const response = await fetch(
				`/api/room/${encodeURIComponent(roomName)}/publish-identification`,
				{
					method: 'POST',
					credentials: 'include',
					headers: {
						'Content-Type': 'application/json'
					}
				}
			);

			if (!response.ok) {
				const error = await response.json();
				addNotification(error.message || ((m: Messages) => m.identifyPhase.publishFailed), 'error');
				isPublishing = false;
			}
		} catch (error) {
			console.error('公布結果錯誤:', error);
			addNotification((m) => m.identifyPhase.publishNetworkError, 'error');
			isPublishing = false;
		}
	};

	const handlePlayerVoted = (data: { votedCount: number; totalEligibleVoters: number }) => {
		votedCount = data.votedCount;
		eligibleVoters = data.totalEligibleVoters;

		// 檢查是否所有人都投票了
		if (data.votedCount >= data.totalEligibleVoters) {
			allPlayersVoted = true;
		}

		addNotification(
			(m) => m.identifyPhase.playerVoted(data.votedCount, data.totalEligibleVoters),
			'info',
			2000
		);
		// 取代尚未完成的舊讀取，避免進度倒退。
		void fetchVotingStatus();
	};

	const handleAllPlayersVoted = (data: { message: string }) => {
		allPlayersVoted = true;
		addNotification(data.message, 'success', 4000);
		void fetchVotingStatus();
	};

	const handleVisibilityChange = () => {
		if (document.visibilityState === 'visible') void fetchVotingStatus();
	};

	onMount(() => {
		// 自動滾動到鑑人階段
		if (phaseElement) {
			setTimeout(() => {
				phaseElement?.scrollIntoView({
					behavior: 'smooth',
					block: 'start'
				});
			}, 100);
		}

		void fetchVotingStatus();
		document.addEventListener('visibilitychange', handleVisibilityChange);

		const socket = getSocket();
		socket?.on('player-voted-identification', handlePlayerVoted);
		socket?.on('all-players-voted-identification', handleAllPlayersVoted);
		// 伺服器在（重新）加入房間成功後才送出 room-update；此時補讀可涵蓋斷線期間錯過的投票。
		socket?.on('room-update', fetchVotingStatus);
	});

	onDestroy(() => {
		statusRequests.invalidate();
		if (typeof document !== 'undefined') {
			document.removeEventListener('visibilitychange', handleVisibilityChange);
		}

		const socket = getSocket();
		socket?.off('player-voted-identification', handlePlayerVoted);
		socket?.off('all-players-voted-identification', handleAllPlayersVoted);
		socket?.off('room-update', fetchVotingStatus);
	});
</script>

<section
	class="identification-phase"
	aria-labelledby="identification-title"
	bind:this={phaseElement}
>
	<h3 id="identification-title">{$t.identifyPhase.heading}</h3>

	{#if !loaded}
		<p role="status">{$t.common.loading}</p>
	{:else if target && !hasVoted}
		<div>
			<h4>{$t.identifyPhase.questions[target]}</h4>
			<p>{$t.identifyPhase.stakes[target]}</p>
		</div>
		<PlayerPicker
			label={$t.identifyPhase.questions[target]}
			players={candidates}
			value={selectedPlayerId}
			onchange={(playerId) => (selectedPlayerId = playerId)}
		/>
		<button
			type="button"
			class="btn-gold submit-btn"
			onclick={submitIdentification}
			disabled={selectedPlayerId === null || isSubmitting}>{$t.identifyPhase.submit}</button
		>
	{:else}
		<h4 role="status">{statusText}</h4>
	{/if}

	<div class="vote-progress">
		<progress
			max={totalEligibleVoters}
			value={votedCount}
			aria-label={$t.identifyPhase.progressLabel}
		></progress>
		<span>{$t.identifyPhase.progress(votedCount, totalEligibleVoters)}</span>
	</div>

	{#if isHost && allPlayersVoted}
		<button
			type="button"
			class="btn-gold publish-btn"
			onclick={publishResults}
			disabled={isPublishing}
		>
			{isPublishing ? $t.identifyPhase.publishing : $t.identifyPhase.publish}
		</button>
	{/if}

	{#if loaded && (!target || hasVoted)}
		<RoundRecap {roomName} />
	{/if}
</section>

<style>
	section {
		display: grid;
		gap: 14px;
		padding: 6px;
	}
	h3,
	h4,
	p {
		margin: 0;
	}
	h3 {
		color: #dec18a;
		font-size: 0.875rem;
		font-weight: 600;
	}
	h4 {
		font-size: 1.25rem;
		font-weight: 700;
		line-height: 1.5;
	}
	p {
		color: #c8c1b4;
		font-size: 0.875rem;
		line-height: 1.6;
	}
	.vote-progress {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: center;
		gap: 12px;
		color: #c8c1b4;
		font-size: 0.875rem;
	}
	progress {
		appearance: none;
		width: 100%;
		height: 6px;
		border: 0;
		border-radius: 3px;
		overflow: hidden;
		background: #ffffff1f;
	}
	progress::-webkit-progress-bar {
		background: transparent;
	}
	progress::-webkit-progress-value {
		background: #c6a664;
	}
	progress::-moz-progress-bar {
		background: #c6a664;
	}
</style>
