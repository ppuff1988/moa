<script lang="ts">
	import { useI18n } from '$lib/i18n';
	import { resolveText, type DisplayText } from '$lib/i18n/display-text';
	import type { Messages } from '$lib/i18n/messages/zh-TW';
	import VotingChip from '$lib/components/ui/VotingChip.svelte';

	const t = useI18n();

	export let roomName: string;
	export let isOpen: boolean = false;

	interface Action {
		id: number;
		ordering: number;
		type: string;
		data: Record<string, unknown>;
		timestamp: Date;
	}

	interface RoundData {
		roundNumber: number;
		phase: string;
		startedAt: Date;
		completedAt: Date | null;
		myOrderIndex: number | null;
		totalPlayers: number;
		playerOrder: Array<{
			playerId: number;
			nickname: string;
			color: string | null;
			colorCode: string | null;
			position: number;
		}>;
		votingResult: {
			firstPlace: { id: number; animal: string; votes: number; rank: 1 };
			secondPlace: {
				id: number;
				animal: string;
				votes: number;
				rank: 2;
				isGenuine: boolean;
			};
			artifacts: Array<{
				id: number;
				animal: string;
				votes: number;
				rank: number | null;
				colorBreakdown: Array<{
					playerId: number;
					nickname: string;
					color: string;
					colorCode: string;
					chips: number;
				}>;
			}>;
		} | null;
		actions: Action[];
		isCompleted: boolean;
		isAttacked: boolean; // 新增：是否在此回合被攻擊
	}

	interface PlayerInfo {
		id: number;
		nickname: string;
		role: { name: string; camp: string } | null;
	}

	interface ActionHistory {
		playerInfo: PlayerInfo;
		rounds: RoundData[];
		currentRound: number | null;
	}

	let actionHistory: ActionHistory | null = null;
	let isLoading = false; // 改為 false，避免阻擋初次調用
	let error: DisplayText | null = null;

	async function fetchActionHistory() {
		isLoading = true;
		error = null;

		try {
			const response = await fetch(`/api/room/${encodeURIComponent(roomName)}/action-history`, {
				credentials: 'include'
			});

			if (response.ok) {
				const data = await response.json();
				if (data.success) {
					actionHistory = data;
				} else {
					error = data.error || ((m: Messages) => m.history.loadFailed);
				}
			} else {
				error = (m) => m.history.unavailable;
			}
		} catch (err) {
			console.error('獲取行動歷史錯誤:', err);
			error = (m) => m.history.networkError;
		} finally {
			isLoading = false;
		}
	}

	function getActionTypeText(type: string, messages: Messages): string {
		const typeMap: Record<string, string> = messages.history.actionTypes;
		return typeMap[type] || type;
	}

	function getPhaseText(phase: string, messages: Messages): string {
		const phaseMap: Record<string, string> = messages.history.phases;
		return phaseMap[phase] || phase;
	}

	// 新增：格式化行動詳情
	function getActionDetails(action: Action, messages: Messages): string[] {
		const text = messages.history.details;
		const details: string[] = [];

		// 根據不同的行動類型顯示不同的詳情
		switch (action.type) {
			case 'identify_artifact':
				if (action.data.artifactName) {
					details.push(text.artifact(String(action.data.artifactName)));
				}
				if (action.data.blocked) {
					details.push(`❌ ${text.unable}`);
				} else if (action.data.result !== undefined) {
					details.push(
						text.result(
							action.data.result ? `${messages.common.genuine} ✓` : `${messages.common.fake} ✗`
						)
					);
				}
				break;

			case 'identify_player':
				if (action.data.targetPlayerNickname) {
					details.push(text.targetPlayer(String(action.data.targetPlayerNickname)));
				}
				if (action.data.blocked) {
					// 只有自己被攻擊才會無法鑑定
					details.push(`❌ ${text.attackedUnableToIdentify}`);
				} else if (action.data.camp) {
					const campText =
						action.data.camp === 'good'
							? `${messages.common.camps.good} 👼`
							: action.data.camp === 'bad'
								? `${messages.common.camps.bad} 😈`
								: String(action.data.camp);
					details.push(text.identifyResult(campText));
				}
				break;

			case 'attack_player':
				if (action.data.targetPlayerNickname) {
					details.push(text.targetPlayer(String(action.data.targetPlayerNickname)));
				}
				if (action.data.attackedRound) {
					details.push(text.affectedInRound(String(action.data.attackedRound)));
				} else if (action.data.blockedRound) {
					// 向後兼容舊的 blockedRound 欄位
					details.push(text.blockedInRound(String(action.data.blockedRound)));
				}
				break;

			case 'block_artifact':
				if (action.data.artifactName) {
					details.push(text.artifact(String(action.data.artifactName)));
				}
				if (action.data.blocked) {
					details.push(`❌ ${text.attackedUnableToBlock}`);
				} else {
					details.push(text.artifactBlocked);
				}
				break;

			case 'swap_artifacts':
				if (action.data.blocked) {
					details.push(`❌ ${text.attackedUnableToSwap}`);
				} else if (action.data.artifactNames && Array.isArray(action.data.artifactNames)) {
					details.push(text.swappedCount(action.data.artifactNames.length));
				} else {
					details.push(text.swapped);
				}
				break;

			case 'fool_player':
				if (action.data.targetPlayerNickname) {
					details.push(text.targetPlayer(String(action.data.targetPlayerNickname)));
				}
				details.push(text.playerFooled);
				break;

			case 'blocked_by_attack':
				if (action.data.reason) {
					details.push(resolveText(String(action.data.reason), messages));
				}
				break;
		}

		return details;
	}

	// 使用響應式語句監聽 isOpen 變化
	$: if (isOpen) {
		// 每次打開時都重新獲取最新數據
		fetchActionHistory();
	}

	function closeModal() {
		isOpen = false;
	}
</script>

{#if isOpen}
	<div
		class="modal-overlay"
		on:click={closeModal}
		on:keydown={(e) => e.key === 'Escape' && closeModal()}
		role="presentation"
		tabindex="-1"
	>
		<div
			class="modal-content"
			on:click|stopPropagation
			on:keydown={() => {}}
			role="dialog"
			aria-modal="true"
			tabindex="0"
		>
			<div class="modal-header">
				<h2>{$t.history.title}</h2>
				<button class="close-btn" on:click={closeModal} aria-label={$t.common.close}>✕</button>
			</div>

			<div class="modal-body">
				{#if isLoading}
					<div class="loading">{$t.history.loading}</div>
				{:else if error}
					<div class="error">{resolveText(error, $t)}</div>
				{:else if actionHistory}
					<div class="player-info">
						<div class="info-row">
							<span class="label">{$t.history.playerColor}</span>
							<span class="value">{$t.names.color(actionHistory.playerInfo.nickname)}</span>
						</div>
						{#if actionHistory.playerInfo.role}
							<div class="info-row">
								<span class="label">{$t.history.role}</span>
								<span class="value">{$t.names.role(actionHistory.playerInfo.role.name)}</span>
								<span
									class="camp-badge"
									class:camp-good={actionHistory.playerInfo.role.camp === 'good'}
									class:camp-bad={actionHistory.playerInfo.role.camp !== 'good'}
								>
									{actionHistory.playerInfo.role.camp === 'good'
										? `${$t.common.camps.good} 👼`
										: `${$t.common.camps.bad} 😈`}
								</span>
							</div>
						{/if}
						{#if actionHistory.currentRound}
							<div class="info-row">
								<span class="label">{$t.history.currentRound}</span>
								<span class="value highlight">{$t.common.round(actionHistory.currentRound)}</span>
							</div>
						{/if}
					</div>

					<div class="rounds-container">
						{#each actionHistory.rounds as round (round.roundNumber)}
							<div
								class="round-card"
								class:round-current={round.roundNumber === actionHistory.currentRound}
								class:round-completed={round.isCompleted}
							>
								<div class="round-header">
									<h3>{$t.common.round(round.roundNumber)}</h3>
									<span class="phase-badge">{getPhaseText(round.phase, $t)}</span>
									{#if round.roundNumber === actionHistory.currentRound}
										<span class="current-badge">{$t.history.inProgress}</span>
									{/if}
								</div>

								{#if round.playerOrder.length > 0}
									<details class="round-summary-section player-order-disclosure">
										<summary class="disclosure-summary">
											<span>{$t.history.playerOrder}</span>
											<small>{$t.common.playerCount(round.playerOrder.length)}</small>
											<span class="disclosure-icon" aria-hidden="true"></span>
										</summary>
										<ol
											class="player-order-list disclosure-content"
											aria-label={$t.history.orderLabel(round.roundNumber)}
										>
											{#each round.playerOrder as orderedPlayer (orderedPlayer.playerId)}
												<li class:is-me={orderedPlayer.playerId === actionHistory.playerInfo.id}>
													<span class="order-number">{orderedPlayer.position}</span>
													<span
														class="player-color-dot"
														style:background={orderedPlayer.colorCode ?? '#6B7280'}
													></span>
													<span class="ordered-player-identity">
														<span class="ordered-player-name">{orderedPlayer.nickname}</span>
														{#if orderedPlayer.playerId === actionHistory.playerInfo.id}
															<span class="me-label">{$t.history.you}</span>
														{/if}
													</span>
													<span class="ordered-player-color"
														>{orderedPlayer.color
															? $t.common.colorLabel(orderedPlayer.color)
															: $t.common.noColor}</span
													>
												</li>
											{/each}
										</ol>
									</details>
								{/if}

								{#if round.myOrderIndex !== null}
									<div class="order-info">
										<span>{$t.history.myOrder(round.myOrderIndex, round.totalPlayers)}</span>
									</div>
								{/if}

								{#if round.votingResult}
									<section
										class="round-summary-section voting-history"
										aria-label={$t.history.voteResultLabel(round.roundNumber)}
									>
										<h4>{$t.history.voteResult}</h4>
										<div class="selected-artifacts">
											<div class="selected-artifact first-place">
												<span>🥇 {$t.history.firstPlace}</span>
												<strong
													>{$t.common.artifactName(round.votingResult.firstPlace.animal)}</strong
												>
												<small
													>{$t.history.firstPlaceVotes(round.votingResult.firstPlace.votes)}</small
												>
											</div>
											<div class="selected-artifact second-place">
												<span>🥈 {$t.history.secondPlace}</span>
												<strong
													>{$t.common.artifactName(round.votingResult.secondPlace.animal)}</strong
												>
												<small class:is-genuine={round.votingResult.secondPlace.isGenuine}>
													{$t.history.secondPlaceVotes(
														round.votingResult.secondPlace.votes,
														round.votingResult.secondPlace.isGenuine
															? $t.common.genuine
															: $t.common.fake
													)}
												</small>
											</div>
										</div>

										<details class="chip-breakdown-disclosure">
											<summary class="disclosure-summary">
												<span>{$t.history.chipDetails}</span>
												<small
													>{$t.history.artifactCount(round.votingResult.artifacts.length)}</small
												>
												<span class="disclosure-icon" aria-hidden="true"></span>
											</summary>
											<div class="artifact-vote-grid disclosure-content">
												{#each round.votingResult.artifacts as artifact (artifact.id)}
													<article
														class="history-artifact"
														class:first-place={artifact.rank === 1}
														class:second-place={artifact.rank === 2}
													>
														<header>
															<div>
																{#if artifact.rank === 1}
																	<span class="artifact-rank">🥇 {$t.history.selected}</span>
																{:else if artifact.rank === 2}
																	<span class="artifact-rank">🥈 {$t.history.selected}</span>
																{:else}
																	<span class="artifact-rank">{$t.common.notSelected}</span>
																{/if}
																<strong>{$t.common.artifactName(artifact.animal)}</strong>
															</div>
															<span class="artifact-vote-total"
																>{artifact.votes}<small>{$t.common.voteUnit(artifact.votes)}</small
																></span
															>
														</header>

														<div class="history-chip-breakdown">
															{#if artifact.colorBreakdown.length === 0}
																<span class="no-chip-detail">{$t.history.noChipDetails}</span>
															{:else}
																{#each artifact.colorBreakdown as chip (`${artifact.id}-${chip.playerId}`)}
																	<div class="history-chip-row">
																		<VotingChip
																			colorCode={chip.colorCode}
																			layers={chip.chips}
																			size="small"
																			label={$t.history.chipLabel(
																				chip.nickname,
																				$t.common.colorLabel(chip.color),
																				chip.chips
																			)}
																		/>
																		<span>
																			<strong>{chip.nickname}</strong>
																			<small>{$t.common.colorLabel(chip.color)}</small>
																		</span>
																		<b>×{chip.chips}</b>
																	</div>
																{/each}
															{/if}
														</div>
													</article>
												{/each}
											</div>
										</details>
									</section>
								{/if}

								<!-- 新增：顯示被攻擊狀態（只有在輪到玩家後才顯示） -->
								{#if round.isAttacked && round.actions.length > 0}
									<div class="attacked-warning">
										<span class="warning-icon">⚠️</span>
										<span>{$t.history.attackedWarning}</span>
									</div>
								{/if}

								{#if round.actions.length > 0}
									<div class="actions-list">
										<h4>{$t.history.actionsHeading}</h4>
										{#each round.actions as action (action.id)}
											<div class="action-item">
												<div class="action-header">
													<span class="action-type">{getActionTypeText(action.type, $t)}</span>
													<!--													<span class="action-time">{formatTimestamp(action.timestamp)}</span>-->
												</div>
												<!-- 新增：顯示更詳細的行動資訊 -->
												{#if getActionDetails(action, $t).length > 0}
													<div class="action-full-details">
														{#each getActionDetails(action, $t) as detail, index (index)}
															<div class="detail-item">{detail}</div>
														{/each}
													</div>
												{/if}
											</div>
										{/each}
									</div>
								{:else if round.isAttacked && round.myOrderIndex !== null}
									<!-- 如果被攻擊且沒有行動，顯示特別提示 -->
									<div class="no-actions">{$t.history.attackedNoAction}</div>
								{:else}
									<div class="no-actions">{$t.history.noActions}</div>
								{/if}

								<!--								<div class="round-footer">-->
								<!--									<span class="timestamp">開始時間: {formatTimestamp(round.startedAt)}</span>-->
								<!--									{#if round.completedAt}-->
								<!--										<span class="timestamp">結束時間: {formatTimestamp(round.completedAt)}</span>-->
								<!--									{/if}-->
								<!--								</div>-->
							</div>
						{/each}

						{#if actionHistory.rounds.length === 0}
							<div class="no-rounds">{$t.history.noRounds}</div>
						{/if}
					</div>
				{/if}
			</div>
		</div>
	</div>
{/if}

<style>
	.modal-overlay {
		position: fixed;
		top: 0;
		left: 0;
		width: 100%;
		height: 100%;
		background: rgba(10, 8, 6, 0.78);
		backdrop-filter: blur(8px);
		display: flex;
		justify-content: center;
		align-items: center;
		z-index: 1000;
		padding: 0.5rem;
	}

	.modal-content {
		background:
			radial-gradient(circle at 12% 0%, rgba(168, 105, 58, 0.16), transparent 32%),
			linear-gradient(155deg, #2b2925 0%, #191816 100%);
		border-radius: 16px;
		max-width: 1200px;
		width: 100%;
		max-height: 90vh;
		display: flex;
		flex-direction: column;
		box-shadow:
			0 24px 72px rgba(7, 5, 3, 0.62),
			inset 0 1px 0 rgba(255, 248, 232, 0.08);
		border: 1px solid rgba(214, 188, 118, 0.32);
		overflow: hidden;
	}

	.modal-header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 1rem 1.25rem;
		border-bottom: 1px solid rgba(214, 188, 118, 0.18);
		background: rgba(255, 248, 232, 0.025);
	}

	.modal-header h2 {
		margin: 0;
		color: #f6f0e7;
		font-size: 1.25rem;
		font-weight: 600;
	}

	.close-btn {
		display: grid;
		place-items: center;
		width: 2.5rem;
		height: 2.5rem;
		background: rgba(255, 248, 232, 0.06);
		border: 1px solid rgba(255, 248, 232, 0.14);
		border-radius: 10px;
		color: #cfc5b8;
		font-size: 1.25rem;
		cursor: pointer;
		padding: 0;
		transition:
			background-color 0.2s,
			border-color 0.2s,
			color 0.2s;
	}

	.close-btn:hover {
		border-color: rgba(214, 188, 118, 0.5);
		background: rgba(214, 188, 118, 0.12);
		color: #f6f0e7;
	}

	.close-btn:focus-visible {
		outline: 2px solid #d6bc76;
		outline-offset: 3px;
	}

	.modal-body {
		padding: 1rem 1.25rem;
		overflow-y: auto;
		flex: 1;
	}

	/* ...existing code... */

	/* 桌面版樣式優化 */
	@media (min-width: 768px) {
		.modal-overlay {
			padding: 1rem;
		}

		.modal-header {
			padding: 1.5rem 2rem;
		}

		.modal-header h2 {
			font-size: 1.5rem;
		}

		.modal-body {
			padding: 1.5rem 2rem;
		}
	}

	.loading,
	.error,
	.no-rounds,
	.no-actions {
		text-align: center;
		padding: 2rem;
		color: #b9afa3;
	}

	.error {
		color: #ef4444;
	}

	.player-info {
		background: rgba(255, 248, 232, 0.055);
		border-radius: 12px;
		padding: 1.25rem;
		margin-bottom: 1.5rem;
		border: 1px solid rgba(214, 188, 118, 0.18);
		box-shadow: inset 0 1px 0 rgba(255, 248, 232, 0.04);
	}

	.info-row {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		margin-bottom: 0.75rem;
	}

	.info-row:last-child {
		margin-bottom: 0;
	}

	.label {
		color: #b9afa3;
		font-size: 0.9rem;
	}

	.value {
		color: #f4eee3;
		font-weight: 500;
	}

	.value.highlight {
		color: #e3c76f;
		font-weight: 600;
	}

	.camp-badge {
		padding: 0.25rem 0.75rem;
		border-radius: 12px;
		font-size: 0.75rem;
		font-weight: 600;
	}

	.camp-badge.camp-good {
		background: rgba(34, 197, 94, 0.2);
		color: #22c55e;
	}

	.camp-badge.camp-bad {
		background: rgba(239, 68, 68, 0.2);
		color: #ef4444;
	}

	.rounds-container {
		display: flex;
		flex-direction: column;
		gap: 1.25rem;
	}

	.round-card {
		background:
			linear-gradient(135deg, rgba(255, 248, 232, 0.07), rgba(255, 248, 232, 0.035)),
			rgba(20, 18, 15, 0.42);
		border-radius: 12px;
		padding: 1.25rem;
		border: 1px solid rgba(214, 188, 118, 0.2);
		box-shadow: inset 0 1px 0 rgba(255, 248, 232, 0.045);
		transition: all 0.3s;
	}

	.round-card.round-current {
		border-color: rgba(226, 195, 101, 0.72);
		box-shadow:
			0 0 24px rgba(185, 131, 45, 0.16),
			inset 0 1px 0 rgba(255, 248, 232, 0.08);
	}

	.round-card.round-completed {
		opacity: 1;
		border-color: rgba(214, 188, 118, 0.26);
	}

	.round-header {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		margin-bottom: 1rem;
	}

	.round-header h3 {
		margin: 0;
		color: #f6f0e7;
		font-size: 1.25rem;
	}

	.phase-badge {
		padding: 0.25rem 0.75rem;
		background: rgba(214, 188, 118, 0.12);
		border: 1px solid rgba(214, 188, 118, 0.22);
		color: #d9c17f;
		border-radius: 12px;
		font-size: 0.75rem;
		font-weight: 600;
	}

	.current-badge {
		padding: 0.25rem 0.75rem;
		background: rgba(226, 195, 101, 0.14);
		border: 1px solid rgba(226, 195, 101, 0.28);
		color: #e6cb78;
		border-radius: 12px;
		font-size: 0.75rem;
		font-weight: 600;
		animation: pulse 2s infinite;
	}

	@keyframes pulse {
		0%,
		100% {
			opacity: 1;
		}
		50% {
			opacity: 0.6;
		}
	}

	.order-info {
		background: rgba(214, 188, 118, 0.08);
		padding: 0.75rem;
		border-radius: 8px;
		margin-bottom: 1rem;
		border-left: 3px solid #d6bc76;
	}

	.order-info span {
		color: #dac98f;
		font-size: 0.9rem;
		font-weight: 500;
	}

	.round-summary-section {
		margin-bottom: 1rem;
		padding: 1rem;
		border: 1px solid rgba(214, 188, 118, 0.2);
		border-radius: 10px;
		background: rgba(15, 12, 9, 0.22);
	}

	.round-summary-section h4 {
		margin: 0 0 0.75rem;
		color: #d6bc76;
		font-size: 0.8rem;
		font-weight: 700;
		letter-spacing: 0.08em;
	}

	.disclosure-summary {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto 1rem;
		align-items: center;
		gap: 0.625rem;
		min-height: 2.25rem;
		color: #d6bc76;
		font-size: 0.8rem;
		font-weight: 700;
		letter-spacing: 0.04em;
		cursor: pointer;
		list-style: none;
	}

	.disclosure-summary::-webkit-details-marker {
		display: none;
	}

	.disclosure-summary small {
		color: #968c80;
		font-size: 0.68rem;
		font-weight: 500;
		letter-spacing: 0;
	}

	.disclosure-summary:focus-visible {
		outline: 2px solid rgba(214, 188, 118, 0.72);
		outline-offset: 4px;
	}

	.disclosure-icon {
		width: 0.5rem;
		height: 0.5rem;
		border-right: 1.5px solid currentColor;
		border-bottom: 1.5px solid currentColor;
		transform: rotate(45deg) translateY(-0.125rem);
		transform-origin: center;
		transition: transform 180ms ease;
	}

	details[open] > .disclosure-summary .disclosure-icon {
		transform: rotate(225deg) translate(-0.125rem, -0.125rem);
	}

	.disclosure-content {
		margin-top: 0.75rem;
	}

	.chip-breakdown-disclosure {
		padding-top: 0.75rem;
		border-top: 1px solid rgba(214, 188, 118, 0.14);
	}

	.player-order-list {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.player-order-list li {
		display: grid;
		grid-template-columns: 1.35rem 0.75rem minmax(0, 1fr) auto;
		align-items: center;
		gap: 0.375rem;
		min-height: 2.25rem;
		padding: 0.375rem 0.625rem;
		border: 1px solid rgba(255, 255, 255, 0.12);
		border-radius: 8px;
		background: rgba(255, 255, 255, 0.045);
		color: #f4eee3;
	}

	.player-order-list li.is-me {
		border-color: rgba(214, 188, 118, 0.52);
		background: rgba(214, 188, 118, 0.1);
	}

	.order-number {
		display: grid;
		place-items: center;
		width: 1.35rem;
		height: 1.35rem;
		border-radius: 50%;
		background: rgba(214, 188, 118, 0.16);
		color: #e8d39a;
		font-size: 0.7rem;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}

	.player-color-dot {
		width: 0.75rem;
		height: 0.75rem;
		justify-self: center;
		border: 1px solid rgba(255, 255, 255, 0.65);
		border-radius: 50%;
		box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.42);
	}

	.ordered-player-identity {
		display: flex;
		align-items: baseline;
		gap: 0.375rem;
		min-width: 0;
	}

	.ordered-player-name {
		overflow: hidden;
		font-size: 0.82rem;
		font-weight: 650;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.ordered-player-color,
	.me-label {
		color: #a99f91;
		font-size: 0.68rem;
	}

	.me-label {
		flex: 0 0 auto;
		color: #d6bc76;
	}

	.selected-artifacts {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.625rem;
		margin-bottom: 0.75rem;
	}

	.selected-artifact {
		display: grid;
		grid-template-columns: 1fr auto;
		align-items: baseline;
		gap: 0.25rem 0.75rem;
		padding: 0.75rem;
		border: 1px solid rgba(255, 255, 255, 0.14);
		border-radius: 8px;
		background: rgba(255, 255, 255, 0.045);
	}

	.selected-artifact > span {
		color: #c5b9aa;
		font-size: 0.72rem;
		font-weight: 700;
	}

	.selected-artifact strong {
		grid-row: 1 / 3;
		grid-column: 2;
		color: #f4eee3;
		font-size: 1.15rem;
	}

	.selected-artifact small {
		color: #efb0a7;
		font-size: 0.72rem;
	}

	.selected-artifact small.is-genuine {
		color: #86d5a1;
	}

	.selected-artifact.first-place {
		border-color: rgba(251, 191, 36, 0.5);
		background: rgba(251, 191, 36, 0.08);
	}

	.selected-artifact.second-place {
		border-color: rgba(203, 213, 225, 0.4);
	}

	.artifact-vote-grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.625rem;
	}

	.history-artifact {
		min-width: 0;
		padding: 0.75rem;
		border: 1px solid rgba(255, 255, 255, 0.1);
		border-radius: 8px;
		background: rgba(0, 0, 0, 0.14);
	}

	.history-artifact.first-place {
		border-color: rgba(251, 191, 36, 0.34);
	}

	.history-artifact.second-place {
		border-color: rgba(203, 213, 225, 0.3);
	}

	.history-artifact header {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 0.75rem;
		margin-bottom: 0.625rem;
	}

	.history-artifact header > div {
		display: flex;
		flex-direction: column;
		gap: 0.125rem;
	}

	.history-artifact header strong {
		color: #f4eee3;
		font-size: 1rem;
	}

	.artifact-rank {
		color: #968c80;
		font-size: 0.65rem;
		font-weight: 700;
	}

	.artifact-vote-total {
		color: #e4c55f;
		font-size: 1.35rem;
		font-weight: 750;
		font-variant-numeric: tabular-nums;
		line-height: 1;
	}

	.artifact-vote-total small {
		margin-left: 0.2rem;
		color: #a99f91;
		font-size: 0.68rem;
	}

	.history-chip-breakdown {
		display: flex;
		flex-direction: column;
		gap: 0.375rem;
	}

	.history-chip-row {
		display: grid;
		grid-template-columns: 2.25rem minmax(0, 1fr) auto;
		align-items: center;
		gap: 0.5rem;
		min-width: 0;
		padding: 0.375rem 0.5rem;
		border-radius: 7px;
		background: rgba(255, 255, 255, 0.045);
	}

	.history-chip-row > span {
		display: flex;
		flex-direction: column;
		min-width: 0;
	}

	.history-chip-row strong {
		overflow: hidden;
		color: #eee6da;
		font-size: 0.75rem;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.history-chip-row small {
		color: #968c80;
		font-size: 0.65rem;
	}

	.history-chip-row b {
		color: #f4eee3;
		font-size: 0.78rem;
		font-variant-numeric: tabular-nums;
	}

	.no-chip-detail {
		color: #7f776e;
		font-size: 0.7rem;
	}

	.actions-list h4 {
		color: #d6bc76;
		font-size: 0.95rem;
		margin: 0 0 0.75rem 0;
		font-weight: 500;
	}

	.action-item {
		background: rgba(0, 0, 0, 0.2);
		border-radius: 8px;
		padding: 0.75rem;
		margin-bottom: 0.5rem;
		border-left: 3px solid #22c55e;
	}

	.action-item:last-child {
		margin-bottom: 0;
	}

	.action-header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-bottom: 0.5rem;
	}

	.action-type {
		color: #f4eee3;
		font-weight: 600;
		font-size: 0.9rem;
	}

	/* 滾動條樣式 */
	.modal-body::-webkit-scrollbar {
		width: 8px;
	}

	.modal-body::-webkit-scrollbar-track {
		background: rgba(0, 0, 0, 0.2);
		border-radius: 4px;
	}

	.modal-body::-webkit-scrollbar-thumb {
		background: rgba(214, 188, 118, 0.3);
		border-radius: 4px;
	}

	.modal-body::-webkit-scrollbar-thumb:hover {
		background: rgba(214, 188, 118, 0.46);
	}

	.action-full-details {
		margin-top: 0.5rem;
		padding-top: 0.5rem;
		border-top: 1px solid rgba(255, 255, 255, 0.1);
		color: #c9beb0;
		font-size: 0.85rem;
	}

	.detail-item {
		margin-left: 1rem;
		position: relative;
		padding-left: 1.25rem;
	}

	.detail-item::before {
		content: '';
		position: absolute;
		left: 0;
		top: 0.6rem;
		width: 0.4rem;
		height: 0.4rem;
		border-radius: 50%;
		background: #d6bc76;
	}

	.attacked-warning {
		background: rgba(239, 68, 68, 0.1);
		border-left: 3px solid #ef4444;
		padding: 0.75rem;
		border-radius: 8px;
		margin-bottom: 1rem;
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}

	.warning-icon {
		font-size: 1.25rem;
		color: #ef4444;
	}

	.attacked-warning span {
		font-size: 0.9rem;
		font-weight: 500;
	}

	@media (max-width: 640px) {
		.selected-artifacts,
		.artifact-vote-grid {
			grid-template-columns: 1fr;
		}

		.player-order-list {
			align-items: stretch;
			flex-direction: column;
		}

		.player-order-list li {
			width: 100%;
		}
	}
</style>
