<script lang="ts">
	import { useI18n } from '$lib/i18n';
	import type { Messages } from '$lib/i18n/messages/zh-TW';
	import SettlementButton from '$lib/components/game/SettlementButton.svelte';
	import ClaimBadge from '$lib/components/game/ClaimBadge.svelte';
	import Portal from '$lib/components/ui/Portal.svelte';
	import VotingChip from '$lib/components/ui/VotingChip.svelte';
	import { addNotification } from '$lib/stores/notifications';
	import type { PublishedVotingResult } from '$lib/types/game';
	import { zodiacImage } from '$lib/utils/discussion';
	import { requestNextRound } from '$lib/utils/nextRound';

	const t = useI18n();

	export let roomName: string;
	export let votingResult: PublishedVotingResult | null = null;
	export let isHost: boolean = false;
	export let currentRound: number = 1;
	export let onNextRound: () => void | Promise<void> = () => {};
	export let isOpen: boolean = true;

	let isStartingNextRound = false;

	// 依名次排列，手機第一眼就看到前兩名；其餘依票數
	$: rankedArtifacts = listArtifacts(votingResult);

	/** 未使用線上投票時只有前兩名，沒有籌碼明細 */
	function listArtifacts(result: PublishedVotingResult | null) {
		if (!result) return [];
		const artifacts = result.artifacts?.length
			? result.artifacts
			: [result.firstPlace, result.secondPlace].map((item) => ({
					...item,
					colorBreakdown: undefined
				}));
		return [...artifacts].sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99) || b.votes - a.votes);
	}

	const startNextRound = async () => {
		if (isStartingNextRound) return;

		isStartingNextRound = true;

		try {
			const response = await requestNextRound({
				roomName,
				currentRound,
				onNextRound,
				onSynchronizationError: () => {
					addNotification((m) => m.voteResult.syncFailed, 'warning');
				}
			});

			if (!response.ok) {
				const error = await response.json();
				addNotification(error.message || ((m: Messages) => m.voteResult.startFailed), 'error');
			}
		} catch (error) {
			console.error('開始下一回合錯誤:', error);
			addNotification((m) => m.voteResult.startNetworkError, 'error');
		} finally {
			isStartingNextRound = false;
		}
	};
</script>

{#if !isOpen}
	<div class="reopen-bar">
		<button type="button" class="btn-quiet toggle-result-btn" on:click={() => (isOpen = true)}>
			{$t.voteResult.expand}
		</button>
	</div>
{/if}

<Portal {isOpen}>
	<div class="modal-backdrop">
		<div class="modal-dialog">
			<div class="voting-result-panel">
				<div class="result-header">
					<h4 class="result-title">{$t.voteResult.title}</h4>
					<button
						type="button"
						class="btn-quiet toggle-result-btn"
						on:click={() => (isOpen = false)}
					>
						{$t.voteResult.collapse}
					</button>
				</div>
				<div class="result-content">
					{#if votingResult}
						<div class="detailed-results" aria-label={$t.voteResult.resultsLabel}>
							{#each rankedArtifacts as beast (beast.id)}
								<article
									class="detailed-result-card"
									class:top-one={beast.rank === 1}
									class:top-two={beast.rank === 2}
									class:genuine={beast.rank === 2 && votingResult.secondPlace.isGenuine}
									class:fake={beast.rank === 2 && !votingResult.secondPlace.isGenuine}
								>
									<img
										src={zodiacImage(beast.animal)}
										alt={$t.common.artifactStatue($t.common.artifactName(beast.animal))}
										width="341"
										height="384"
										decoding="async"
									/>
									<div class="copy">
										<header>
											<h5>{$t.names.animal(beast.animal)}</h5>
											{#if beast.rank === 1}
												<span class="rank">{$t.history.firstPlace}</span>
												<span class="muted">{$t.history.notRevealed}</span>
											{:else if beast.rank === 2}
												<span class="rank">{$t.history.secondPlace}</span>
												<ClaimBadge
													claim={votingResult.secondPlace.isGenuine ? 'genuine' : 'fake'}
													prominent
												/>
											{:else}
												<span class="muted">{$t.common.notSelected}</span>
											{/if}
										</header>
										{#if beast.colorBreakdown}
											<div
												class="color-breakdown"
												aria-label={$t.voteResult.colorVotes($t.common.artifactName(beast.animal))}
											>
												{#each beast.colorBreakdown as item (`${beast.id}-${item.color}`)}
													<div class="color-chip-row">
														<VotingChip
															colorCode={item.colorCode}
															layers={item.chips}
															size="small"
															label={$t.voteResult.chipLabel(
																$t.common.colorLabel(item.color),
																item.chips
															)}
														/>
														<span>{$t.common.colorLabel(item.color)}</span>
														<strong>×{item.chips}</strong>
													</div>
												{:else}
													<span class="muted">{$t.voteResult.noChips}</span>
												{/each}
											</div>
										{/if}
									</div>
									<strong class="detailed-vote-total"
										>{beast.votes}<span>{$t.common.voteUnit(beast.votes)}</span></strong
									>
								</article>
							{/each}
						</div>
					{:else}
						<p class="muted" role="status">{$t.voteResult.loading}</p>
					{/if}
				</div>
				{#if isHost}
					<div class="host-actions">
						{#if currentRound < 3}
							<button
								class="btn-gold start-round-btn"
								on:click={startNextRound}
								disabled={isStartingNextRound}
							>
								{#if isStartingNextRound}
									<span class="spinner"></span>
									<span>{$t.voteResult.starting}</span>
								{:else}
									{$t.voteResult.startRound(currentRound + 1)}
								{/if}
							</button>
						{:else}
							<SettlementButton {roomName} {currentRound} {isHost} />
						{/if}
					</div>
				{/if}
			</div>
		</div>
	</div>
</Portal>

<style>
	.modal-backdrop {
		position: fixed;
		inset: 0;
		height: 100dvh;
		z-index: 10000;
		display: flex;
		justify-content: center;
		align-items: center;
		padding: max(0.5rem, env(safe-area-inset-top)) 0.5rem max(0.5rem, env(safe-area-inset-bottom));
		box-sizing: border-box;
		background: rgba(0, 0, 0, 0.7);
		pointer-events: auto;
	}

	.modal-dialog {
		display: flex;
		width: 100%;
		max-width: 900px;
		/* 手機瀏覽器工具列出現時 100vh 會超出可見範圍，因此跟著背景層（100dvh）的高度 */
		max-height: 100%;
		min-height: 0;
	}

	.voting-result-panel {
		display: flex;
		flex-direction: column;
		gap: 12px;
		width: 100%;
		min-width: 0;
		padding: 14px;
		border: 1px solid var(--panel-border);
		border-radius: 16px;
		background: var(--panel-bg);
		color: #f5f1e8;
		box-shadow: 0 16px 48px rgba(0, 0, 0, 0.5);
	}

	.result-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
	}

	.result-title {
		margin: 0;
		font-size: 1.25rem;
		font-weight: 700;
	}

	.toggle-result-btn {
		flex-shrink: 0;
		min-height: 44px;
		padding: 0.375rem 1rem;
		font-size: 0.9375rem;
	}

	.reopen-bar {
		position: sticky;
		bottom: calc(1rem + env(safe-area-inset-bottom));
		z-index: 10;
		display: flex;
		justify-content: center;
		margin-top: 1rem;
	}

	.reopen-bar .toggle-result-btn {
		background: var(--panel-bg);
	}

	/* 只有結果可以捲動，標題與主要按鈕固定在畫面內 */
	.result-content {
		flex: 1 1 auto;
		min-height: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
	}

	.detailed-results {
		display: grid;
		gap: 8px;
	}

	.detailed-result-card {
		display: grid;
		grid-template-columns: 52px minmax(0, 1fr) auto;
		align-items: start;
		gap: 6px 10px;
		grid-template-rows: auto 1fr;
		min-width: 0;
		padding: 10px;
		border: 1px solid #79633c66;
		border-radius: 8px;
	}

	.top-one,
	.top-two {
		border-color: #c6a664;
		background: #c6a66414;
	}

	/* 第二名公布真偽是這一輪的重點，整張卡片一起標示 */
	.top-two.genuine {
		border-color: #6dbb87;
		background: #2f7a4d40;
		box-shadow: inset 4px 0 0 #6dbb87;
	}

	.top-two.fake {
		border-color: #e07a68;
		background: #b03a2e40;
		box-shadow: inset 4px 0 0 #e07a68;
	}

	img {
		width: 100%;
		height: auto;
		border-radius: 6px;
	}

	/* 籌碼另起一列並延伸到票數下方，窄螢幕才能並排 */
	.copy {
		display: contents;
	}

	.detailed-result-card img {
		grid-row: 1 / span 2;
	}

	.detailed-vote-total {
		grid-area: 1 / 3;
	}

	.color-breakdown {
		grid-column: 2 / -1;
	}

	header {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 2px 8px;
	}

	h5 {
		margin: 0;
		font-size: 1.125rem;
		font-weight: 700;
	}

	.rank {
		color: #dec18a;
		font-size: 0.8125rem;
		font-weight: 600;
	}

	.muted {
		margin: 0;
		color: #c8c1b4;
		font-size: 0.8125rem;
	}

	.detailed-vote-total {
		display: flex;
		align-items: baseline;
		gap: 0.25rem;
		font-size: 1.375rem;
		font-variant-numeric: tabular-nums;
		line-height: 1.3;
	}

	.detailed-vote-total span {
		color: #c8c1b4;
		font-size: 0.75rem;
	}

	.color-breakdown {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}

	.color-chip-row {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		padding: 2px 8px 2px 4px;
		border: 1px solid #ffffff1f;
		border-radius: 8px;
		font-size: 0.75rem;
		white-space: nowrap;
	}

	.host-actions {
		flex-shrink: 0;
		display: grid;
	}

	.spinner {
		width: 16px;
		height: 16px;
		border: 2px solid #ffffff4d;
		border-top-color: #fff;
		border-radius: 50%;
		animation: spin 0.8s linear infinite;
	}

	@keyframes spin {
		to {
			transform: rotate(360deg);
		}
	}

	@media (min-width: 700px) {
		.detailed-results {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}

		.host-actions {
			justify-content: center;
		}
	}

	/* 最窄的手機仍可並排兩種顏色 */
	@media (max-width: 360px) {
		.detailed-result-card {
			grid-template-columns: 40px minmax(0, 1fr) auto;
			gap: 6px 8px;
		}

		.color-chip-row {
			gap: 2px;
			padding: 2px 4px 2px 0;
		}
	}
</style>
