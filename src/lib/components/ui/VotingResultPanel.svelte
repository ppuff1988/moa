<script lang="ts">
	import { useI18n } from '$lib/i18n';
	import type { Messages } from '$lib/i18n/messages/zh-TW';
	import SettlementButton from '$lib/components/game/SettlementButton.svelte';
	import Portal from '$lib/components/ui/Portal.svelte';
	import VotingChip from '$lib/components/ui/VotingChip.svelte';
	import { addNotification } from '$lib/stores/notifications';
	import type { PublishedVotingResult } from '$lib/types/game';
	import { requestNextRound } from '$lib/utils/nextRound';

	const t = useI18n();

	export let roomName: string;
	export let votingResult: PublishedVotingResult | null = null;
	export let isHost: boolean = false;
	export let currentRound: number = 1;
	export let onNextRound: () => void | Promise<void> = () => {};
	export let isOpen: boolean = true;

	let isStartingNextRound = false;

	// 獲取排名徽章（使用獎牌圖示）
	const getRankBadge = (rank: number) => {
		if (rank === 1) return '🥇';
		if (rank === 2) return '🥈';
		return rank.toString();
	};

	const getZodiacImagePath = (animal: string) => {
		const zodiacMap: Record<string, number> = {
			鼠: 1,
			牛: 2,
			虎: 3,
			兔: 4,
			龍: 5,
			蛇: 6,
			馬: 7,
			羊: 8,
			猴: 9,
			雞: 10,
			狗: 11,
			豬: 12
		};
		const imageNumber = zodiacMap[animal] ?? 1;
		return `/zodiac/zodiac_${imageNumber.toString().padStart(2, '0')}.png`;
	};

	// 依名次排列，手機第一眼就看到前兩名；其餘依票數
	$: rankedArtifacts = [...(votingResult?.artifacts ?? [])].sort(
		(a, b) => (a.rank ?? 99) - (b.rank ?? 99) || b.votes - a.votes
	);
	$: topTwo = votingResult ? [votingResult.firstPlace, votingResult.secondPlace] : [];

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
		<button type="button" class="toggle-result-btn" on:click={() => (isOpen = true)}>
			{$t.voteResult.expand}
		</button>
	</div>
{/if}

<Portal {isOpen}>
	<div class="modal-backdrop">
		<div class="modal-dialog">
			<div class="voting-result-panel">
				<button
					type="button"
					class="toggle-result-btn collapse-btn"
					on:click={() => (isOpen = false)}
				>
					{$t.voteResult.collapse}
				</button>
				<div class="result-header">
					<h4 class="result-title">{$t.voteResult.title}</h4>
					<p class="result-description">{$t.voteResult.description}</p>
				</div>
				<div class="result-content">
					{#if votingResult && topTwo.length === 2}
						{#if votingResult.artifacts?.length}
							<div class="detailed-results" aria-label={$t.voteResult.resultsLabel}>
								{#each rankedArtifacts as beast (beast.id)}
									<article
										class="detailed-result-card"
										class:top-one={beast.rank === 1}
										class:top-two={beast.rank === 2}
									>
										<div class="detailed-result-main">
											<figure class="artifact-portrait-frame">
												<img
													class="artifact-portrait-image"
													src={getZodiacImagePath(beast.animal)}
													alt={$t.common.artifactStatue($t.common.artifactName(beast.animal))}
													width="341"
													height="384"
													decoding="async"
												/>
											</figure>

											<div class="detailed-result-copy">
												<div class="detailed-result-header">
													<div class="rank-identity">
														{#if beast.rank === 1 || beast.rank === 2}
															<span
																class="result-medal"
																aria-label={beast.rank === 1
																	? $t.voteResult.goldMedal
																	: $t.voteResult.silverMedal}
															>
																{getRankBadge(beast.rank)}
															</span>
														{/if}
														<div>
															<span class="result-rank">
																{beast.rank ? $t.common.rank(beast.rank) : $t.common.notSelected}
															</span>
															<h5>{$t.common.artifactName(beast.animal)}</h5>
														</div>
													</div>
													<strong class="detailed-vote-total"
														>{beast.votes}<span>{$t.common.voteUnit(beast.votes)}</span></strong
													>
												</div>

												<div
													class="color-breakdown"
													aria-label={$t.voteResult.colorVotes(
														$t.common.artifactName(beast.animal)
													)}
												>
													{#if beast.colorBreakdown.length === 0}
														<span class="zero-chip-result">{$t.voteResult.noChips}</span>
													{:else}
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
														{/each}
													{/if}
												</div>
											</div>
										</div>

										{#if beast.rank === 1}
											<div class="detailed-status pending">{$t.voteResult.firstPlacePending}</div>
										{:else if beast.rank === 2}
											<div
												class="detailed-status"
												class:is-real={votingResult.secondPlace.isGenuine}
											>
												{$t.voteResult.secondPlace(
													votingResult.secondPlace.isGenuine ? $t.common.genuine : $t.common.fake
												)}
											</div>
										{/if}
									</article>
								{/each}
							</div>
						{:else}
							<div class="all-results">
								{#each topTwo as beast, index (beast.id)}
									<div class="result-card" class:top-one={index === 0} class:top-two={index === 1}>
										<div class="rank-badge-large">{getRankBadge(index + 1)}</div>
										<div class="beast-info">
											<h5 class="beast-name">{$t.common.artifactName(beast.animal)}</h5>
											<div class="vote-count">{$t.common.votes(beast.votes)}</div>
										</div>
										{#if index === 0}
											<div class="beast-status-pending">{$t.voteResult.pending}</div>
										{:else if index === 1}
											<!-- 第二名一定會公布真偽 -->
											<div
												class="beast-status-large"
												class:is-real={votingResult.secondPlace.isGenuine}
											>
												{votingResult.secondPlace.isGenuine
													? `${$t.common.genuine} ✓`
													: `${$t.common.fake} ✗`}
											</div>
										{/if}
									</div>
								{/each}
							</div>
						{/if}
					{:else}
						<div class="no-votes-message">
							<p>{$t.voteResult.loading}</p>
						</div>
					{/if}

					{#if isHost}
						<div class="host-actions">
							{#if currentRound < 3}
								<button
									class="primary-btn start-round-btn"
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
	</div>
</Portal>

<style>
	.modal-backdrop {
		position: fixed;
		top: 0;
		left: 0;
		width: 100%;
		height: 100%;
		background: rgba(0, 0, 0, 0.85);
		display: flex;
		justify-content: center;
		align-items: center;
		z-index: 10000;
		animation: fadeIn 0.3s ease-out;
		padding: 1rem;
		box-sizing: border-box;
		pointer-events: auto;
	}

	@keyframes fadeIn {
		from {
			opacity: 0;
		}
		to {
			opacity: 1;
		}
	}

	.modal-dialog {
		max-width: 900px;
		width: 100%;
		max-height: calc(100vh - 2rem);
		overflow-y: auto;
		animation: slideIn 0.4s ease-out;
	}

	@keyframes slideIn {
		from {
			transform: translateY(-50px) scale(0.95);
			opacity: 0;
		}
		to {
			transform: translateY(0) scale(1);
			opacity: 1;
		}
	}

	.voting-result-panel {
		display: flex;
		flex-direction: column;
		gap: 1rem;
		padding: 2rem 2.5rem;
		background: linear-gradient(135deg, #2d1810 0%, #1a0f0a 100%);
		border: 3px solid #d4af37;
		border-radius: 20px;
		box-shadow:
			0 20px 60px rgba(212, 175, 55, 0.4),
			0 0 40px rgba(212, 175, 55, 0.2);
	}

	.toggle-result-btn {
		min-height: 44px;
		padding: 0.5rem 1.25rem;
		border: 1px solid rgba(212, 175, 55, 0.7);
		border-radius: 0.75rem;
		background: #2d1810;
		color: #f4e5b1;
		font-size: 0.9375rem;
		font-weight: 600;
		cursor: pointer;
	}

	.toggle-result-btn:focus-visible {
		outline: 2px solid #f4e5b1;
		outline-offset: 2px;
	}

	/* 結果較長時，捲動中仍可收起 */
	.collapse-btn {
		position: sticky;
		top: 0.5rem;
		z-index: 2;
		align-self: flex-end;
	}

	.reopen-bar {
		position: sticky;
		bottom: calc(1rem + env(safe-area-inset-bottom));
		z-index: 10;
		display: flex;
		justify-content: center;
		margin-top: 1rem;
	}

	.result-header {
		text-align: center;
		margin-bottom: 0.5rem;
	}

	.result-title {
		color: #d4af37;
		font-size: 1.875rem;
		font-weight: 700;
		margin: 0 0 0.75rem 0;
		text-shadow:
			0 0 20px rgba(212, 175, 55, 0.6),
			0 2px 4px rgba(0, 0, 0, 0.3);
		letter-spacing: 0.05em;
	}

	.result-description {
		color: #e8d4a0;
		font-size: 1rem;
		margin: 0;
	}

	.result-content {
		display: flex;
		flex-direction: column;
		gap: 1.5rem;
		align-items: center;
		width: 100%;
	}

	.all-results {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
		gap: 1.25rem;
		width: 100%;
		max-width: 900px;
	}

	.no-votes-message {
		text-align: center;
		padding: 2rem;
		color: #e8d4a0;
		font-size: 1.125rem;
	}

	.result-card {
		background: linear-gradient(135deg, rgba(212, 175, 55, 0.1) 0%, rgba(184, 151, 90, 0.08) 100%);
		border: 2px solid rgba(212, 175, 55, 0.3);
		border-radius: 16px;
		padding: 1.5rem 1.75rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.875rem;
		box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
		transition: all 0.3s ease;
		min-height: 180px;
		justify-content: center;
	}

	.result-card.top-one {
		background: linear-gradient(135deg, rgba(212, 175, 55, 0.25) 0%, rgba(184, 151, 90, 0.15) 100%);
		border: 3px solid rgba(212, 175, 55, 0.7);
		box-shadow: 0 8px 24px rgba(212, 175, 55, 0.3);
	}

	.result-card.top-two {
		background: linear-gradient(
			135deg,
			rgba(192, 192, 192, 0.25) 0%,
			rgba(169, 169, 169, 0.15) 100%
		);
		border: 3px solid rgba(192, 192, 192, 0.7);
		box-shadow: 0 8px 24px rgba(192, 192, 192, 0.25);
	}

	.result-card:hover {
		transform: translateY(-2px);
		box-shadow: 0 12px 32px rgba(0, 0, 0, 0.4);
	}

	.rank-badge-large {
		font-size: 3.5rem;
		filter: drop-shadow(0 4px 8px rgba(0, 0, 0, 0.3));
		animation: bounce 0.6s ease-in-out;
	}

	@keyframes bounce {
		0%,
		100% {
			transform: translateY(0);
		}
		50% {
			transform: translateY(-10px);
		}
	}

	.beast-info {
		text-align: center;
	}

	.beast-name {
		color: #d4af37;
		font-size: 1.75rem;
		font-weight: 700;
		margin: 0 0 0.5rem 0;
	}

	.vote-count {
		color: #e8d4a0;
		font-size: 1.25rem;
		font-weight: 600;
	}

	.beast-status-large {
		font-size: 1.25rem;
		font-weight: 600;
		padding: 0.75rem 1.5rem;
		border-radius: 12px;
		box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
		white-space: nowrap;
	}

	.beast-status-large.is-real {
		background: linear-gradient(135deg, #22c55e 0%, #16a34a 100%);
		color: white;
		font-weight: 700;
	}

	.beast-status-large:not(.is-real) {
		background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%);
		color: white;
		font-weight: 700;
	}

	.beast-status-pending {
		font-size: 1.25rem;
		font-weight: 600;
		color: #e8d4a0;
		padding: 0.75rem 1.5rem;
		border-radius: 12px;
		background: rgba(255, 255, 255, 0.1);
		border: 2px dashed rgba(212, 175, 55, 0.5);
		white-space: nowrap;
	}

	.host-actions {
		margin-top: 1rem;
		display: flex;
		justify-content: center;
	}

	.start-round-btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.875rem;
		padding: 1rem 2.5rem;
		background: linear-gradient(135deg, #d4af37 0%, #f4e5b1 50%, #d4af37 100%);
		color: #1a1a1a;
		border: none;
		border-radius: 0.875rem;
		font-size: 1.0625rem;
		font-weight: 700;
		cursor: pointer;
		transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
		box-shadow: 0 4px 16px rgba(212, 175, 55, 0.3);
		position: relative;
		overflow: hidden;
		animation: pulse-glow 2s ease-in-out infinite;
	}

	.start-round-btn::before {
		content: '';
		position: absolute;
		inset: 0;
		background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.3), transparent);
		transform: translateX(-100%);
		transition: transform 0.6s ease;
	}

	.start-round-btn:hover::before {
		transform: translateX(100%);
	}

	.start-round-btn:hover:not(:disabled) {
		transform: translateY(-3px);
		box-shadow: 0 8px 24px rgba(212, 175, 55, 0.5);
	}

	.start-round-btn:active:not(:disabled) {
		transform: translateY(-1px);
	}

	.start-round-btn:disabled {
		opacity: 0.5;
		cursor: not-allowed;
		background: linear-gradient(135deg, #6b7280 0%, #4b5563 100%);
		animation: none;
	}

	.spinner {
		width: 16px;
		height: 16px;
		border: 2px solid rgba(26, 26, 26, 0.3);
		border-top: 2px solid #1a1a1a;
		border-radius: 50%;
		animation: spin 0.8s linear infinite;
	}

	@keyframes spin {
		0% {
			transform: rotate(0deg);
		}
		100% {
			transform: rotate(360deg);
		}
	}

	@keyframes pulse-glow {
		0%,
		100% {
			box-shadow: 0 4px 16px rgba(212, 175, 55, 0.3);
		}
		50% {
			box-shadow: 0 8px 24px rgba(212, 175, 55, 0.6);
		}
	}

	.detailed-results {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.875rem;
	}

	.detailed-result-card {
		display: flex;
		flex-direction: column;
		gap: 0.875rem;
		min-width: 0;
		padding: 1rem;
		border: 1px solid rgba(212, 175, 55, 0.28);
		border-radius: 12px;
		background: rgba(255, 255, 255, 0.05);
	}

	.detailed-result-card.top-one {
		border-color: rgba(251, 191, 36, 0.78);
		background: rgba(251, 191, 36, 0.1);
	}

	.detailed-result-card.top-two {
		border-color: rgba(203, 213, 225, 0.72);
		background: rgba(203, 213, 225, 0.08);
	}

	.detailed-result-main {
		display: grid;
		grid-template-columns: 5.5rem minmax(0, 1fr);
		align-items: start;
		gap: 0.875rem;
		min-width: 0;
	}

	.artifact-portrait-frame {
		position: relative;
		isolation: isolate;
		overflow: hidden;
		width: 100%;
		margin: 0;
		aspect-ratio: 341 / 384;
		border: 1px solid rgba(212, 175, 55, 0.34);
		border-radius: 10px;
		background: #9b8b70;
		box-shadow: inset 0 0 0 1px rgba(255, 244, 208, 0.08);
	}

	.artifact-portrait-frame::after {
		content: '';
		position: absolute;
		inset: 0;
		z-index: 1;
		background: linear-gradient(to bottom, transparent 62%, rgba(28, 15, 10, 0.2));
		pointer-events: none;
	}

	.artifact-portrait-image {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: cover;
		filter: sepia(0.08) saturate(0.8) contrast(1.06) brightness(0.84);
	}

	.top-one .artifact-portrait-frame {
		border-color: rgba(251, 191, 36, 0.72);
		box-shadow:
			inset 0 0 0 1px rgba(255, 244, 208, 0.12),
			0 0.35rem 1rem rgba(104, 70, 9, 0.24);
	}

	.top-two .artifact-portrait-frame {
		border-color: rgba(203, 213, 225, 0.66);
	}

	.detailed-result-card:not(.top-one):not(.top-two) .artifact-portrait-image {
		filter: sepia(0.12) saturate(0.62) contrast(1.02) brightness(0.7);
	}

	.detailed-result-copy {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		min-width: 0;
	}

	.detailed-result-header {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 1rem;
	}

	.rank-identity {
		display: flex;
		align-items: center;
		gap: 0.625rem;
		min-width: 0;
	}

	.result-medal {
		display: grid;
		place-items: center;
		width: 2.5rem;
		height: 2.5rem;
		flex: 0 0 auto;
		border: 1px solid rgba(255, 255, 255, 0.14);
		border-radius: 50%;
		background: rgba(18, 13, 9, 0.28);
		font-size: 1.7rem;
		line-height: 1;
		filter: drop-shadow(0 0.3rem 0.3rem rgba(12, 8, 5, 0.32));
	}

	.top-one .result-medal {
		border-color: rgba(251, 191, 36, 0.5);
		background: rgba(251, 191, 36, 0.1);
	}

	.top-two .result-medal {
		border-color: rgba(203, 213, 225, 0.42);
		background: rgba(203, 213, 225, 0.08);
	}

	.result-rank {
		color: rgba(255, 255, 255, 0.62);
		font-size: 0.6875rem;
		font-weight: 700;
		letter-spacing: 0.08em;
	}

	.detailed-result-header h5 {
		margin: 0.125rem 0 0;
		color: #f8e7b0;
		font-size: 1.25rem;
	}

	.detailed-vote-total {
		display: flex;
		align-items: baseline;
		gap: 0.25rem;
		color: #fbbf24;
		font-size: 1.75rem;
		font-variant-numeric: tabular-nums;
		line-height: 1;
	}

	.detailed-vote-total span {
		font-size: 0.75rem;
		color: rgba(255, 255, 255, 0.62);
	}

	.color-breakdown {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(5.75rem, 1fr));
		gap: 0.5rem;
		min-height: 2rem;
	}

	.color-chip-row {
		display: grid;
		grid-template-columns: 1.75rem minmax(0, 1fr) auto;
		align-items: center;
		gap: 0.4rem;
		min-width: 0;
		padding: 0.4rem 0.5rem;
		border: 1px solid rgba(255, 255, 255, 0.12);
		border-radius: 8px;
		background: rgba(0, 0, 0, 0.16);
		color: rgba(255, 255, 255, 0.82);
		font-size: 0.75rem;
	}

	.color-chip-row strong {
		font-variant-numeric: tabular-nums;
		color: #fff;
	}

	.color-chip-row > span {
		white-space: nowrap;
	}

	.zero-chip-result {
		grid-column: 1 / -1;
		color: rgba(255, 255, 255, 0.5);
		font-size: 0.75rem;
	}

	.detailed-status {
		margin-top: auto;
		padding-top: 0.75rem;
		border-top: 1px solid rgba(255, 255, 255, 0.12);
		color: #fca5a5;
		font-size: 0.8125rem;
		font-weight: 700;
	}

	.detailed-status.is-real {
		color: #86efac;
	}

	.detailed-status.pending {
		color: #fcd34d;
	}

	@media (max-width: 768px) {
		.modal-dialog {
			max-height: calc(100vh - 1rem);
		}

		.voting-result-panel {
			padding: 1.5rem;
		}

		.result-title {
			font-size: 1.5rem;
		}

		.result-description {
			font-size: 0.9375rem;
		}

		.all-results {
			grid-template-columns: repeat(2, 1fr);
			gap: 1rem;
		}

		.result-card {
			min-height: 160px;
			padding: 1.25rem;
		}

		.rank-badge-large {
			font-size: 2.5rem;
		}

		.beast-name {
			font-size: 1.25rem;
		}

		.vote-count {
			font-size: 1rem;
		}

		.beast-status-large {
			font-size: 0.875rem;
			padding: 0.5rem 0.75rem;
			white-space: nowrap;
		}

		.beast-status-pending {
			font-size: 0.875rem;
			padding: 0.5rem 0.75rem;
			white-space: nowrap;
		}
	}

	@media (max-width: 640px) {
		.detailed-results {
			grid-template-columns: 1fr;
		}

		.detailed-result-main {
			grid-template-columns: 6rem minmax(0, 1fr);
		}
	}

	@media (max-width: 480px) {
		.voting-result-panel {
			padding: 1.25rem;
		}

		.all-results {
			grid-template-columns: repeat(2, 1fr);
			gap: 0.75rem;
		}

		.result-card {
			min-height: 140px;
			padding: 1rem;
		}

		.rank-badge-large {
			font-size: 2rem;
		}

		.beast-name {
			font-size: 1.125rem;
		}

		.vote-count {
			font-size: 0.9375rem;
		}

		.beast-status-large {
			font-size: 0.75rem;
			padding: 0.5rem 0.625rem;
		}

		.beast-status-pending {
			font-size: 0.75rem;
			padding: 0.5rem 0.625rem;
		}

		.detailed-results {
			grid-template-columns: 1fr;
		}
	}

	@media (max-width: 360px) {
		.detailed-result-main {
			grid-template-columns: 4.75rem minmax(0, 1fr);
			gap: 0.625rem;
		}

		.color-breakdown {
			grid-template-columns: 1fr;
		}
	}

	/* 英文獸首名稱較長：名稱不換行，空間不足時票數移到下一行 */
	.detailed-result-header:lang(en) {
		flex-wrap: wrap;
		gap: 0.5rem 1rem;
	}

	.detailed-result-header h5:lang(en) {
		font-size: 1rem;
		white-space: nowrap;
	}
</style>
