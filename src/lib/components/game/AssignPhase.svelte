<script lang="ts">
	import { useI18n } from '$lib/i18n';
	import type { Player } from '$lib/types/game';
	import PlayerPicker from './PlayerPicker.svelte';

	const t = useI18n();
	/** 指派下一位行動者；全員行動完後改為進入討論 */
	let {
		players,
		assignablePlayers,
		onAssign,
		onEnterDiscussion
	}: {
		players: Player[];
		assignablePlayers: Player[];
		onAssign: (playerId: number | string) => void;
		onEnterDiscussion: () => void;
	} = $props();
</script>

<div class="assign-phase">
	{#if players.length === 0}
		<p role="status">{$t.assignPhase.loadingPlayers}</p>
	{:else if assignablePlayers.length === 0}
		<h4>{$t.assignPhase.allActed}</h4>
		<p>{$t.assignPhase.roundActionsFinished}</p>
		<button type="button" class="btn-gold enter-discussion-btn" onclick={onEnterDiscussion}
			>{$t.assignPhase.enterDiscussion}</button
		>
	{:else}
		<h4>{$t.assignPhase.heading}</h4>
		<p>{$t.assignPhase.description(assignablePlayers.length)}</p>
		<PlayerPicker label={$t.assignPhase.heading} players={assignablePlayers} onchange={onAssign} />
	{/if}
</div>

<style>
	.assign-phase {
		display: grid;
		gap: 10px;
	}
	h4,
	p {
		margin: 0;
	}
	h4 {
		font-size: 1.125rem;
		font-weight: 700;
	}
	p {
		color: #c8c1b4;
		font-size: 0.875rem;
		line-height: 1.6;
	}
</style>
