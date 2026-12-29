<script lang="ts">
	import { useI18n } from '$lib/i18n';
	import { lobbyStep, type LobbyState, type LobbyStep } from '$lib/utils/lobby-step';

	const t = useI18n();
	/** 固定在大廳底部：說明目前在等什麼，並只提供這位玩家當下該按的按鈕 */
	let {
		state,
		busy = false,
		onaction,
		onundo
	}: {
		state: LobbyState;
		/** 上一個操作還在送出 */
		busy?: boolean;
		onaction: (action: NonNullable<LobbyStep['action']>) => void;
		onundo: (target: NonNullable<LobbyStep['canUndo']>) => void;
	} = $props();

	const step = $derived(lobbyStep(state));
	const hint = $derived(
		{
			needPlayers: $t.lobbyStep.needPlayers(state.minPlayers - state.playerCount),
			pressReady: $t.lobbyStep.pressReady(state.readyCount, state.playerCount),
			waitReady: $t.lobbyStep.waitReady(state.readyCount, state.playerCount),
			confirmSeats: $t.lobby.confirmSeatsFirst,
			canStart: $t.lobbyStep.canStart,
			canSelect: $t.lobbyStep.canSelect,
			waitHost: $t.lobby.waitingForHost,
			waitHostSelect: $t.lobbyStep.waitHostSelect,
			chooseRole: $t.lobbyStep.chooseRole(state.readyCount, state.playerCount),
			canLock: $t.lobbyStep.canLock(state.readyCount, state.playerCount),
			waitSelection: $t.lobbyStep.waitSelection(state.readyCount, state.playerCount)
		}[step.hint]
	);
	const actionLabels = $derived({
		ready: $t.playerCard.getReady,
		lock: $t.playerCard.lock,
		select: $t.roomHeader.selectRoles,
		start: $t.roomHeader.startGame,
		seats: $t.lobbyStep.goToSeats
	});
	const { action, canUndo } = $derived(step);
</script>

<div class="next-step">
	<p role="status">{hint}</p>
	{#if canUndo || action}
		<div class="buttons">
			{#if canUndo}
				<button type="button" class="btn-quiet" disabled={busy} onclick={() => onundo(canUndo)}
					>{canUndo === 'lock' ? $t.playerCard.unlock : $t.playerCard.cancelReady}</button
				>
			{/if}
			{#if action}
				<button type="button" class="btn-gold" disabled={busy} onclick={() => onaction(action)}
					>{actionLabels[action]}</button
				>
			{/if}
		</div>
	{/if}
</div>

<style>
	.next-step {
		position: sticky;
		bottom: max(0.5rem, env(safe-area-inset-bottom));
		z-index: 5;
		display: grid;
		gap: 10px;
		padding: 12px;
		border: 1px solid var(--panel-border);
		border-radius: 16px;
		background: var(--panel-bg);
		box-shadow: 0 8px 32px #000000a0;
	}
	p {
		margin: 0;
		color: #f5f1e8;
		font-weight: 600;
		line-height: 1.5;
		text-align: center;
	}
	.buttons {
		display: flex;
		justify-content: center;
		gap: 10px;
	}
	button {
		padding-inline: 1rem;
	}
	.btn-gold {
		flex: 1;
		max-width: 24rem;
	}
	.btn-quiet {
		flex: none;
	}
</style>
