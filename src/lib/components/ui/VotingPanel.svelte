<script lang="ts">
	import { useI18n } from '$lib/i18n';
	import type { Messages } from '$lib/i18n/messages/zh-TW';
	import Portal from '$lib/components/ui/Portal.svelte';
	import ArtifactDisplay from '$lib/components/ui/ArtifactDisplay.svelte';
	import { addNotification } from '$lib/stores/notifications';
	import type { PublishedVotingResult } from '$lib/types/game';
	import { createLatestRequestTracker } from '$lib/utils/latestRequest';
	import { getSocket } from '$lib/utils/socket';
	import { onDestroy, onMount } from 'svelte';

	const t = useI18n();

	interface BeastHead {
		id: number;
		animal: string;
		votes: number;
		identifiedIsGenuine?: boolean;
	}

	export let roomName: string;
	export let beastHeads: BeastHead[] = [];
	export let identifiedArtifacts: number[] = [];
	export let failedIdentifications: number[] = [];
	export let blockedArtifacts: number[] = [];
	export let isHost: boolean = false;
	export let onlineVotingEnabled: boolean = false;
	export let currentRound: number = 1;
	export let onVotesSubmitted: (result: PublishedVotingResult) => void = () => {};

	let voteInputs: Record<number, number> = {};
	let showConfirmDialog = false;
	let topTwoForConfirmation: number[] = []; // 僅用於確認對話框中顯示排名
	let onlineVoteInputs: Record<number, number> = {};
	let onlineState: {
		round: number;
		chipBalance: number;
		totalPlayers: number;
		playerColor: string | null;
		playerColorCode: string | null;
		hasSubmitted: boolean;
		ownVotes: Record<string, number>;
		submittedPlayers: Array<{
			playerId: number;
			color: string | null;
			colorCode: string | null;
		}>;
	} | null = null;
	let isLoadingOnlineState = false;
	let isSubmittingOnline = false;
	let showOnlineConfirmDialog = false;
	let onlineInputsInitialized = false;
	const onlineStateRequests = createLatestRequestTracker();

	$: onlineAllocated = Object.values(onlineVoteInputs).reduce((sum, chips) => sum + chips, 0);
	$: onlineAvailable = onlineState
		? onlineState.hasSubmitted
			? onlineState.chipBalance + onlineAllocated
			: onlineState.chipBalance
		: 0;
	$: onlineRemaining = onlineState?.hasSubmitted
		? onlineState.chipBalance
		: Math.max(0, onlineAvailable - onlineAllocated);
	$: onlineCanSubmit =
		Boolean(onlineState) &&
		!onlineState?.hasSubmitted &&
		!isSubmittingOnline &&
		(currentRound < 3 || onlineRemaining === 0);

	// 12生肖排序（用於同票數時的排序）
	const ZODIAC_ORDER = ['鼠', '牛', '虎', '兔', '龍', '蛇', '馬', '羊', '猴', '雞', '狗', '豬'];

	// 初始化投票輸入
	$: {
		if (beastHeads.length > 0 && Object.keys(voteInputs).length === 0) {
			voteInputs = {};
			beastHeads.forEach((beast) => {
				voteInputs[beast.id] = 0;
			});
		}
	}

	// 計算前兩名的函數
	function calculateTopTwo(): number[] {
		// 創建投票數組並排序
		const votedBeasts = beastHeads.map((beast) => ({
			id: beast.id,
			animal: beast.animal,
			votes: voteInputs[beast.id] || 0
		}));

		// 排序規則：
		// 1. 票數高的在前
		// 2. 同票數時，按12生肖排序（鼠最小，豬最大）
		votedBeasts.sort((a, b) => {
			if (b.votes !== a.votes) {
				return b.votes - a.votes; // 票數降序
			}
			// 同票數時，按生肖順序
			const orderA = ZODIAC_ORDER.indexOf(a.animal);
			const orderB = ZODIAC_ORDER.indexOf(b.animal);
			return orderA - orderB; // 生肖順序升序（鼠最小）
		});

		// 返回前兩名的ID
		return votedBeasts.slice(0, 2).map((b) => b.id);
	}

	// 顯示確認對話框
	function showConfirmation() {
		const totalVotes = Object.values(voteInputs).reduce((sum, votes) => sum + votes, 0);
		if (totalVotes === 0) {
			addNotification((m) => m.voting.needOneVote, 'warning');
			return;
		}

		// 計算排名用於確認對話框顯示
		topTwoForConfirmation = calculateTopTwo();
		showConfirmDialog = true;
	}

	// 取消提交
	function cancelSubmit() {
		showConfirmDialog = false;
		topTwoForConfirmation = [];
	}

	// 確認提交投票
	async function confirmSubmit() {
		showConfirmDialog = false;
		await submitVotes();
		topTwoForConfirmation = [];
	}

	// 提交投票
	async function submitVotes() {
		try {
			const response = await fetch(`/api/room/${encodeURIComponent(roomName)}/submit-votes`, {
				method: 'POST',
				credentials: 'include',
				headers: {
					'Content-Type': 'application/json'
				},
				body: JSON.stringify({ votes: voteInputs })
			});

			if (response.ok) {
				const data = await response.json();
				addNotification((m) => m.voting.submitSuccess, 'success');
				onVotesSubmitted(data.votingResult);
			} else {
				const error = await response.json();
				addNotification(error.message || ((m: Messages) => m.voting.submitFailed), 'error');
			}
		} catch (error) {
			console.error('提交投票錯誤:', error);
			addNotification((m) => m.voting.submitNetworkError, 'error');
		}
	}

	// 處理投票輸入變更，確保數值>=0
	function handleVoteInput(beastId: number, event: Event) {
		const target = event.target as HTMLInputElement;
		const value = +target.value;
		if (value < 0 || isNaN(value)) {
			voteInputs[beastId] = 0;
		} else {
			voteInputs[beastId] = Math.floor(value); // 確保是整數
		}
	}

	async function fetchOnlineVotingState() {
		if (!onlineVotingEnabled) return;
		const requestSequence = onlineStateRequests.start();
		isLoadingOnlineState = true;
		try {
			const response = await fetch(`/api/room/${encodeURIComponent(roomName)}/online-voting`, {
				credentials: 'include'
			});
			const data = await response.json();
			if (!onlineStateRequests.isLatest(requestSequence)) return;
			if (!response.ok) {
				addNotification(data.message || ((m: Messages) => m.voting.loadFailed), 'error');
				return;
			}

			onlineState = data;
			if (!onlineInputsInitialized || data.hasSubmitted) {
				onlineVoteInputs = Object.fromEntries(
					beastHeads.map((beast) => [beast.id, Number(data.ownVotes?.[beast.id] ?? 0)])
				);
				onlineInputsInitialized = true;
			}
		} catch (error) {
			if (!onlineStateRequests.isLatest(requestSequence)) return;
			console.error('載入線上投票狀態錯誤:', error);
			addNotification((m) => m.voting.loadNetworkError, 'error');
		} finally {
			if (onlineStateRequests.isLatest(requestSequence)) isLoadingOnlineState = false;
		}
	}

	function adjustOnlineVote(beastId: number, difference: number) {
		if (!onlineState || onlineState.hasSubmitted || isSubmittingOnline) return;
		const currentValue = onlineVoteInputs[beastId] ?? 0;
		if (difference > 0 && onlineAllocated >= onlineAvailable) return;
		onlineVoteInputs = {
			...onlineVoteInputs,
			[beastId]: Math.max(0, currentValue + difference)
		};
	}

	function openOnlineConfirmation() {
		if (!onlineCanSubmit) {
			if (currentRound === 3 && onlineRemaining > 0) {
				const chips = onlineRemaining;
				addNotification((m) => m.voting.finalRoundRemaining(chips), 'warning');
			}
			return;
		}
		showOnlineConfirmDialog = true;
	}

	async function submitOnlineVotes() {
		if (!onlineState || isSubmittingOnline) return;
		showOnlineConfirmDialog = false;
		isSubmittingOnline = true;
		try {
			const response = await fetch(`/api/room/${encodeURIComponent(roomName)}/online-voting`, {
				method: 'POST',
				credentials: 'include',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ votes: onlineVoteInputs })
			});
			const data = await response.json();
			if (!response.ok) {
				addNotification(data.message || ((m: Messages) => m.voting.submitFailed), 'error');
				return;
			}

			// 提交前送出的讀取可能較晚回來；作廢後立即鎖定，不依賴下一次讀取成功。
			onlineStateRequests.invalidate();
			isLoadingOnlineState = false;
			onlineState = { ...onlineState, hasSubmitted: true, chipBalance: data.chipBalance };
			addNotification((m) => m.voting.votesLocked, 'success');
			if (data.completed && data.votingResult) {
				onVotesSubmitted(data.votingResult);
			} else {
				await fetchOnlineVotingState();
			}
		} catch (error) {
			console.error('提交線上投票錯誤:', error);
			addNotification((m) => m.voting.submitNetworkError, 'error');
		} finally {
			isSubmittingOnline = false;
		}
	}

	const handleOnlineVotingProgress = () => {
		void fetchOnlineVotingState();
	};

	onMount(() => {
		if (!onlineVotingEnabled) return;
		void fetchOnlineVotingState();
		getSocket()?.on('online-voting-progress', handleOnlineVotingProgress);
	});

	onDestroy(() => {
		onlineStateRequests.invalidate();
		getSocket()?.off('online-voting-progress', handleOnlineVotingProgress);
	});
</script>

{#if onlineVotingEnabled}
	<div class="online-voting-panel" aria-busy={isLoadingOnlineState || isSubmittingOnline}>
		<div class="online-voting-heading">
			<div>
				<p class="round-kicker">{$t.voting.phase}</p>
				<h4>{$t.voting.onlineHeading}</h4>
			</div>
			{#if onlineState}
				<div class="submission-progress" aria-label={$t.voting.progressLabel}>
					<strong>{onlineState.submittedPlayers.length}/{onlineState.totalPlayers}</strong>
					<span>{$t.voting.submitted}</span>
				</div>
			{/if}
		</div>

		{#if isLoadingOnlineState && !onlineState}
			<div class="online-loading" role="status">{$t.voting.loadingChips}</div>
		{:else if onlineState}
			<div class="chip-wallet">
				<div class="wallet-stat">
					<span>{$t.voting.chipsInHand}</span>
					<strong>{onlineAvailable}</strong>
				</div>
				<div class="wallet-stat">
					<span>{$t.voting.chipsOnTable}</span>
					<strong>{onlineAllocated}</strong>
				</div>
				<div class="wallet-stat remaining">
					<span>{currentRound === 3 ? $t.voting.chipsMustUse : $t.voting.chipsKept}</span>
					<strong>{onlineRemaining}</strong>
				</div>
			</div>

			<div class="submitted-colors" role="group" aria-label={$t.voting.submittedPlayers}>
				<span class="submitted-label">{$t.voting.submissionStatus}</span>
				{#if onlineState.submittedPlayers.length === 0}
					<span class="no-submissions">{$t.voting.noneSubmitted}</span>
				{:else}
					{#each onlineState.submittedPlayers as submitted (submitted.playerId)}
						<span class="submitted-chip">
							<span class="chip-dot" style:background={submitted.colorCode ?? '#6B7280'}></span>
							{submitted.color ? $t.names.color(submitted.color) : $t.common.noColor}
						</span>
					{/each}
				{/if}
			</div>

			<ArtifactDisplay
				{beastHeads}
				{identifiedArtifacts}
				{failedIdentifications}
				{blockedArtifacts}
				{currentRound}
				votingControls={{
					allocations: onlineVoteInputs,
					remaining: onlineRemaining,
					playerColorCode: onlineState.playerColorCode ?? '#6B7280',
					locked: onlineState.hasSubmitted || isSubmittingOnline,
					onAdjust: adjustOnlineVote
				}}
			/>

			{#if onlineState.hasSubmitted}
				<div class="ballot-locked" role="status">
					<strong>{$t.voting.locked}</strong>
					<span>{$t.voting.lockedHint}</span>
				</div>
			{:else}
				{#if currentRound === 3 && onlineRemaining > 0}
					<p class="final-round-warning" role="alert">
						{$t.voting.finalRoundWarning(onlineRemaining)}
					</p>
				{/if}
				<button
					type="button"
					class="btn-gold online-submit-btn"
					disabled={!onlineCanSubmit}
					on:click={openOnlineConfirmation}
				>
					{onlineAllocated === 0 ? $t.voting.keepAll : $t.voting.submitChips(onlineAllocated)}
				</button>
			{/if}
		{/if}
	</div>
{:else}
	<div class="voting-panel">
		<div class="skills-header">
			<h4 class="action-subtitle">{$t.voting.phase}</h4>
			<p class="skills-description">
				{isHost ? $t.voting.hostDescription : $t.voting.guestDescription}
			</p>
		</div>

		{#if isHost}
			<div class="voting-section">
				<div class="voting-grid">
					{#each beastHeads as beast (beast.id)}
						<div class="vote-input-row">
							<label for="vote-{beast.id}" class="vote-label">
								<span class="vote-beast-name">
									{$t.names.animal(beast.animal)}
								</span>
							</label>
							<input
								id="vote-{beast.id}"
								type="number"
								min="0"
								class="vote-input"
								bind:value={voteInputs[beast.id]}
								placeholder="0"
								on:input={(e) => handleVoteInput(beast.id, e)}
							/>
						</div>
					{/each}
				</div>
				<button class="btn-gold submit-votes-btn" on:click={showConfirmation}>
					<span>{$t.voting.submitResult}</span>
					<span class="btn-arrow">→</span>
				</button>
			</div>
		{:else}
			<div class="waiting-container">
				<div class="waiting-content">
					<div class="waiting-icon">
						<svg
							class="hourglass-icon"
							xmlns="http://www.w3.org/2000/svg"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							stroke-width="2"
							stroke-linecap="round"
							stroke-linejoin="round"
						>
							<path d="M5 22h14" />
							<path d="M5 2h14" />
							<path
								d="M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22"
							/>
							<path d="M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2" />
						</svg>
					</div>
					<h3 class="waiting-title">{$t.voting.hostSetting}</h3>
					<div class="waiting-dots">
						<span class="dot"></span>
						<span class="dot"></span>
						<span class="dot"></span>
					</div>
				</div>
			</div>
		{/if}
	</div>
{/if}

<Portal isOpen={showOnlineConfirmDialog}>
	<div class="modal-overlay">
		<div class="modal-container online-confirm-dialog">
			<div class="confirm-dialog-content">
				<h4>{$t.voting.confirmHeading}</h4>
				<div class="vote-summary">
					{#each beastHeads.filter((beast) => (onlineVoteInputs[beast.id] ?? 0) > 0) as beast (beast.id)}
						<div class="vote-summary-item">
							<span class="summary-beast-name">{$t.names.animal(beast.animal)}</span>
							<span class="summary-votes">{$t.common.chips(onlineVoteInputs[beast.id])}</span>
						</div>
					{/each}
					{#if onlineAllocated === 0}
						<p class="zero-vote-copy">{$t.voting.zeroVotes}</p>
					{/if}
				</div>
				<p class="modal-warning">{$t.voting.cannotUndo}</p>
				<div class="modal-actions">
					<button class="btn-quiet secondary-btn" on:click={() => (showOnlineConfirmDialog = false)}
						>{$t.common.cancel}</button
					>
					<button
						class="btn-gold confirm-btn"
						on:click={submitOnlineVotes}
						disabled={isSubmittingOnline}
					>
						{isSubmittingOnline ? $t.voting.submitting : $t.voting.confirmAndLock}
					</button>
				</div>
			</div>
		</div>
	</div>
</Portal>

<!-- 確認對話框 -->
<Portal isOpen={showConfirmDialog}>
	<div class="modal-overlay">
		<div class="modal-container">
			<div class="confirm-dialog-content">
				<p class="modal-description">{$t.voting.confirmDescription}</p>
				<div class="vote-summary">
					{#each beastHeads
						.filter((b) => (voteInputs[b.id] || 0) > 0)
						.sort((a, b) => {
							const votesA = voteInputs[a.id] || 0;
							const votesB = voteInputs[b.id] || 0;
							if (votesB !== votesA) {
								return votesB - votesA; // 票數降序
							}
							// 同票數時，按生肖順序
							const orderA = ZODIAC_ORDER.indexOf(a.animal);
							const orderB = ZODIAC_ORDER.indexOf(b.animal);
							return orderA - orderB;
						}) as beast (beast.id)}
						<div
							class="vote-summary-item"
							class:is-top-two={topTwoForConfirmation.includes(beast.id)}
						>
							<span class="summary-beast-name">
								{$t.names.animal(beast.animal)}
								{#if topTwoForConfirmation.includes(beast.id)}
									<span class="rank-badge"
										>{topTwoForConfirmation[0] === beast.id
											? $t.history.firstPlace
											: $t.history.secondPlace}</span
									>
								{/if}
							</span>
							<span class="summary-votes">{$t.common.votes(voteInputs[beast.id])}</span>
						</div>
					{/each}
				</div>
				<p class="modal-warning">{$t.voting.revealWarning}</p>
				<div class="modal-actions">
					<button class="btn-quiet secondary-btn" on:click={cancelSubmit}>{$t.common.cancel}</button
					>
					<button class="btn-gold confirm-btn" on:click={confirmSubmit}>
						<span>{$t.voting.confirmSubmit}</span>
						<span class="confirm-arrow">→</span>
					</button>
				</div>
			</div>
		</div>
	</div>
</Portal>

<style>
	.voting-panel {
		display: flex;
		flex-direction: column;
		gap: 0;
		width: 100%;
		max-width: 100%;
		overflow: hidden;
	}

	.skills-header {
		margin-bottom: 0;
		padding: 0 1rem;
	}

	.action-subtitle {
		color: hsl(var(--foreground));
		font-size: 1rem;
		font-weight: 600;
		text-align: center;
		margin: 0;
	}

	.skills-description {
		color: hsl(var(--muted-foreground));
		font-size: 0.875rem;
		text-align: center;
		margin-top: 0.5rem;
	}

	.voting-section {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 1.5rem;
		padding: 1.5rem 1rem;
		width: 100%;
		max-width: 100%;
		box-sizing: border-box;
	}

	.voting-grid {
		display: grid;
		grid-template-columns: repeat(2, 1fr);
		gap: 1rem;
		width: 100%;
		max-width: 100%;
		box-sizing: border-box;
	}

	@media (max-width: 480px) {
		.voting-grid {
			grid-template-columns: repeat(2, 1fr);
			gap: 0.75rem;
		}

		.voting-section {
			padding: 1rem 0.5rem;
		}
	}

	@media (min-width: 481px) and (max-width: 768px) {
		.voting-grid {
			grid-template-columns: repeat(2, 1fr);
			gap: 1rem;
			max-width: 500px;
		}
	}

	@media (min-width: 769px) and (max-width: 1024px) {
		.voting-grid {
			grid-template-columns: repeat(2, 1fr);
			max-width: 600px;
		}
	}

	@media (min-width: 1025px) {
		.voting-grid {
			grid-template-columns: repeat(4, 1fr);
			max-width: 900px;
		}
	}

	.vote-input-row {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		padding: 1rem 0.5rem;
		background: rgba(255, 255, 255, 0.05);
		border: 1px solid rgba(255, 255, 255, 0.15);
		border-radius: calc(var(--radius));
		transition: var(--transition-elegant);
		width: 100%;
		min-width: 0;
		box-sizing: border-box;
	}

	.vote-input-row:hover {
		background: rgba(255, 255, 255, 0.08);
		border-color: rgba(212, 175, 55, 0.3);
		transform: translateY(-2px);
	}

	.vote-label {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.25rem;
		text-align: center;
		cursor: pointer;
		width: 100%;
		min-width: 0;
	}

	.vote-beast-name {
		color: hsl(var(--foreground));
		font-weight: 600;
		font-size: 0.9375rem;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		width: 100%;
	}

	@media (max-width: 480px) {
		.vote-beast-name {
			font-size: 0.875rem;
		}

		.vote-input-row {
			padding: 0.75rem 0.5rem;
		}
	}

	.vote-input {
		width: 65px;
		max-width: 100%;
		padding: 0.5rem 0.25rem;
		background: rgba(255, 255, 255, 0.1);
		border: 2px solid rgba(212, 175, 55, 0.4);
		border-radius: calc(var(--radius) - 2px);
		color: hsl(var(--foreground));
		font-size: 1rem;
		font-weight: 600;
		text-align: center;
		transition: var(--transition-elegant);
		box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
		box-sizing: border-box;
	}

	@media (max-width: 480px) {
		.vote-input {
			width: 60px;
			font-size: 0.9375rem;
			padding: 0.4rem 0.25rem;
		}
	}

	.vote-input:focus {
		outline: none;
		border-color: rgba(212, 175, 55, 0.8);
		background: rgba(255, 255, 255, 0.15);
		box-shadow: 0 0 0 3px rgba(212, 175, 55, 0.2);
	}

	.vote-input:hover {
		border-color: rgba(212, 175, 55, 0.6);
		background: rgba(255, 255, 255, 0.12);
	}

	/* 等待容器樣式 */
	.submit-votes-btn {
		margin-top: 1rem;
	}

	.rank-badge {
		color: #dec18a;
		font-size: 0.8125rem;
		font-weight: 600;
	}

	.modal-actions button {
		flex: 1;
		min-width: 0;
	}

	/* 手機上固定在畫面底部，四個獸首仍可捲動 */
	@media (max-width: 768px) {
		.online-submit-btn {
			position: sticky;
			bottom: max(0.5rem, env(safe-area-inset-bottom));
			z-index: 5;
		}
	}

	.waiting-container {
		display: flex;
		justify-content: center;
		align-items: center;
		padding: 0.5rem 2rem 1rem;
		min-height: auto;
	}

	.waiting-content {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 1.25rem;
		max-width: 500px;
		text-align: center;
	}

	.waiting-icon {
		width: 88px;
		height: 88px;
		display: flex;
		align-items: center;
		justify-content: center;
		background: linear-gradient(135deg, rgba(212, 175, 55, 0.2), rgba(212, 175, 55, 0.3));
		border-radius: 50%;
		border: 3px solid rgba(212, 175, 55, 0.5);
		box-shadow: 0 8px 24px rgba(212, 175, 55, 0.3);
		animation: pulse-glow 2s ease-in-out infinite;
	}

	.hourglass-icon {
		width: 44px;
		height: 44px;
		color: rgba(212, 175, 55, 1);
		animation: rotate-hourglass 3s ease-in-out infinite;
	}

	@keyframes rotate-hourglass {
		0%,
		100% {
			transform: rotate(0deg);
		}
		50% {
			transform: rotate(180deg);
		}
	}

	@keyframes pulse-glow {
		0%,
		100% {
			box-shadow:
				0 8px 24px rgba(212, 175, 55, 0.3),
				0 0 0 0 rgba(212, 175, 55, 0.4);
		}
		50% {
			box-shadow:
				0 8px 32px rgba(212, 175, 55, 0.5),
				0 0 0 15px rgba(212, 175, 55, 0);
		}
	}

	.waiting-title {
		color: hsl(var(--foreground));
		font-size: 1.25rem;
		font-weight: 700;
		margin: 0;
		text-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
		line-height: 1.3;
		letter-spacing: 0.02em;
		text-align: center;
	}

	.waiting-dots {
		display: flex;
		gap: 0.625rem;
		align-items: center;
		justify-content: center;
		margin-top: 0.25rem;
	}

	.dot {
		width: 12px;
		height: 12px;
		background: rgba(212, 175, 55, 0.8);
		border-radius: 50%;
		animation: bounce-dots 1.4s ease-in-out infinite;
		box-shadow: 0 2px 4px rgba(212, 175, 55, 0.3);
	}

	.dot:nth-child(1) {
		animation-delay: 0s;
	}

	.dot:nth-child(2) {
		animation-delay: 0.2s;
	}

	.dot:nth-child(3) {
		animation-delay: 0.4s;
	}

	@keyframes bounce-dots {
		0%,
		60%,
		100% {
			transform: translateY(0);
			opacity: 0.7;
		}
		30% {
			transform: translateY(-15px);
			opacity: 1;
		}
	}

	.modal-overlay {
		position: fixed;
		top: 0;
		left: 0;
		right: 0;
		bottom: 0;
		background: rgba(0, 0, 0, 0.75);
		display: flex;
		align-items: center;
		justify-content: center;
		z-index: 10000;
		backdrop-filter: blur(6px);
		pointer-events: auto;
		animation: fadeIn 0.3s ease-out;
	}

	@keyframes fadeIn {
		from {
			opacity: 0;
		}
		to {
			opacity: 1;
		}
	}

	.modal-container {
		background: var(--panel-bg);
		border: 1px solid var(--panel-border);
		border-radius: 16px;
		padding: 1.5rem;
		color: #f5f1e8;
		max-width: 520px;
		width: 90%;
		max-height: 90vh;
		overflow-y: auto;
		box-shadow: 0 25px 70px rgba(0, 0, 0, 0.6);
		box-sizing: border-box;
	}

	@media (max-width: 480px) {
		.modal-container {
			padding: 1.5rem 1rem;
			width: 95%;
			max-height: 85vh;
			border-radius: 16px;
		}
	}

	/* Modal 內容樣式 */
	.confirm-dialog-content {
		display: flex;
		flex-direction: column;
		gap: 1rem;
		width: 100%;
		box-sizing: border-box;
	}

	.modal-description {
		color: #d8d1c4;
		font-size: 1rem;
		margin: 0 0 1.25rem 0;
		text-align: center;
		font-weight: 500;
	}

	@media (max-width: 480px) {
		.modal-description {
			font-size: 0.9375rem;
			margin-bottom: 1rem;
		}
	}

	.vote-summary {
		background: #ffffff06;
		border: 1px solid #79633c66;
		border-radius: 12px;
		padding: 1rem;
		display: flex;
		flex-direction: column;
		gap: 0.875rem;
		max-height: 280px;
		overflow-y: auto;
		width: 100%;
		box-sizing: border-box;
	}

	@media (max-width: 480px) {
		.vote-summary {
			padding: 0.75rem;
			gap: 0.75rem;
			max-height: 240px;
		}
	}

	.vote-summary-item {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 1rem 1.25rem;
		background: #ffffff06;
		border-radius: 8px;
		border: 1px solid #79633c66;
		transition: all 0.2s ease;
		gap: 0.5rem;
		min-width: 0;
	}

	@media (max-width: 480px) {
		.vote-summary-item {
			padding: 0.75rem 1rem;
			border-radius: 8px;
		}
	}

	.vote-summary-item.is-top-two {
		background: #c6a66414;
		border-color: #c6a664;
	}

	.summary-beast-name {
		color: #f5f1e8;
		font-weight: 700;
		font-size: 1.125rem;
		display: flex;
		align-items: center;
		gap: 0.625rem;
		flex: 1;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	@media (max-width: 480px) {
		.summary-beast-name {
			font-size: 1rem;
			gap: 0.5rem;
		}
	}

	.summary-votes {
		color: #d8d1c4;
		font-weight: 700;
		font-size: 1.25rem;
		flex-shrink: 0;
	}

	@media (max-width: 480px) {
		.summary-votes {
			font-size: 1.125rem;
		}
	}

	.modal-warning {
		color: #dec18a;
		font-size: 0.9375rem;
		text-align: center;
		margin: 1.25rem 0 0 0;
		font-weight: 600;
	}

	@media (max-width: 480px) {
		.modal-warning {
			font-size: 0.875rem;
			margin-top: 1rem;
		}
	}

	.modal-actions {
		display: flex;
		gap: 1rem;
		justify-content: center;
		margin-top: 1.5rem;
		width: 100%;
	}

	@media (max-width: 480px) {
		.modal-actions {
			flex-direction: row;
			gap: 0.75rem;
			margin-top: 1.25rem;
		}
	}

	.online-voting-panel {
		--voting-text-strong: #f4eee3;
		--voting-text-muted: #c5b9aa;
		--voting-text-gold: #d6bc76;
		display: flex;
		flex-direction: column;
		gap: 1rem;
		width: 100%;
		padding: 0.25rem;
		color: var(--voting-text-strong);
		box-sizing: border-box;
	}

	.online-voting-heading {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
	}

	.round-kicker {
		margin: 0 0 0.25rem;
		color: var(--voting-text-gold);
		font-size: 0.75rem;
		font-weight: 700;
		letter-spacing: 0.12em;
		text-transform: uppercase;
	}

	.online-voting-heading h4 {
		margin: 0;
		color: var(--voting-text-strong);
		font-size: 1.25rem;
		font-weight: 650;
		letter-spacing: -0.015em;
		text-shadow: 0 1px 12px rgba(13, 9, 6, 0.45);
	}

	.submission-progress {
		display: flex;
		align-items: baseline;
		gap: 0.375rem;
		padding: 0.5rem 0.75rem;
		border: 1px solid rgba(214, 188, 118, 0.26);
		border-radius: 999px;
		background: rgba(197, 185, 170, 0.1);
	}

	.submission-progress strong,
	.wallet-stat strong {
		color: var(--voting-text-strong);
		font-variant-numeric: tabular-nums;
	}

	.submission-progress span {
		color: var(--voting-text-muted);
		font-size: 0.75rem;
	}

	.chip-wallet {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0;
		border-block: 1px solid rgba(214, 188, 118, 0.2);
	}

	.wallet-stat {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		padding: 0.75rem 1rem;
		border-right: 1px solid rgba(214, 188, 118, 0.2);
	}

	.wallet-stat:last-child {
		border-right: 0;
	}

	.wallet-stat span {
		color: var(--voting-text-muted);
		font-size: 0.75rem;
		font-weight: 500;
	}

	.wallet-stat strong {
		font-size: 1.5rem;
		line-height: 1;
	}

	.wallet-stat.remaining strong {
		color: var(--voting-text-gold);
	}

	.submitted-colors {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 0.25rem 0.5rem;
		min-height: 2rem;
	}

	.submitted-label {
		font-size: 0.75rem;
		font-weight: 700;
		color: var(--voting-text-gold);
	}

	.no-submissions,
	.submitted-chip {
		font-size: 0.75rem;
		color: var(--voting-text-muted);
	}

	.submitted-chip {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
	}

	.chip-dot {
		width: 0.75rem;
		height: 0.75rem;
		border: 1px solid rgba(255, 255, 255, 0.7);
		border-radius: 50%;
		box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.45);
	}

	.ballot-locked,
	.final-round-warning,
	.online-loading {
		padding: 0.875rem 1rem;
		border-radius: var(--radius);
		line-height: 1.5;
	}

	.ballot-locked {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		border: 1px solid hsl(var(--secondary) / 0.4);
		background: hsl(var(--secondary) / 0.1);
	}

	.ballot-locked span,
	.online-loading {
		color: var(--voting-text-muted);
	}

	.final-round-warning {
		margin: 0;
		border: 1px solid rgba(251, 191, 36, 0.45);
		background: rgba(251, 191, 36, 0.1);
		color: #fcd34d;
	}

	.online-confirm-dialog h4 {
		margin: 0 0 1rem;
		color: #f5f1e8;
		font-size: 1.25rem;
	}

	.zero-vote-copy {
		margin: 0;
		padding: 0.75rem;
		border-radius: var(--radius);
		background: rgba(109, 90, 68, 0.08);
		color: #d8d1c4;
		line-height: 1.5;
	}

	@media (max-width: 640px) {
		.online-voting-panel {
			gap: 0.5rem;
			padding: 0;
		}

		.online-voting-heading h4 {
			font-size: 1.125rem;
		}

		.submission-progress {
			padding: 0.25rem 0.625rem;
		}

		.wallet-stat {
			flex-direction: row;
			align-items: baseline;
			justify-content: space-between;
			padding: 0.5rem;
		}

		.submitted-colors {
			min-height: 0;
		}

		.wallet-stat strong {
			font-size: 1.25rem;
		}
	}
</style>
