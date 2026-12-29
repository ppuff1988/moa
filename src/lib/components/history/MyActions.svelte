<script lang="ts">
	import { useI18n } from '$lib/i18n';
	import ClaimBadge from '$lib/components/game/ClaimBadge.svelte';
	import type { HistoryRound } from '$lib/types/action-history';
	import { describeAction } from '$lib/utils/action-history';
	import { zodiacImage } from '$lib/utils/discussion';

	const t = useI18n();
	/** 本人在一輪裡做的每件事：一件一列，依序為動作、對象、結果 */
	let { round }: { round: HistoryRound } = $props();
	const actions = $derived(
		round.actions.map((action) => ({ id: action.id, ...describeAction(action, round.playerOrder) }))
	);
	const verbs: Record<string, string> = $derived($t.history.verbs);
</script>

{#if actions.length > 0}
	<ol>
		{#each actions as { id, type, animal, player, outcome } (id)}
			<li>
				<span class="verb">{verbs[type] ?? type}</span>
				<span class="target">
					{#if animal}
						<img src={zodiacImage(animal)} alt="" />{$t.names.animal(animal)}
					{:else if player}
						<span class="dot" style:background={player.colorCode ?? '#aaa'}></span>{player.nickname}
					{/if}
				</span>
				{#if outcome?.kind === 'claim'}
					<ClaimBadge claim={outcome.claim} />
				{:else if outcome?.kind === 'camp'}
					<span class="camp" class:bad={outcome.camp === 'bad'}
						>{$t.common.camps[outcome.camp]}</span
					>
				{:else if outcome?.kind === 'effectiveIn'}
					<span class="note">{$t.history.effectiveIn(outcome.round)}</span>
				{:else if outcome}
					<span class="note">{$t.history.outcomes[outcome.kind]}</span>
				{/if}
			</li>
		{/each}
	</ol>
	{#if round.isAttacked}<p>{$t.history.attackedNote}</p>{/if}
{:else if round.isAttacked && round.myOrderIndex !== null}
	<p>{$t.history.attackedNote}</p>
{:else}
	<p>{round.myOrderIndex === null ? $t.history.notYourTurn : $t.history.noActions}</p>
{/if}

<style>
	ol {
		display: grid;
		gap: 6px;
		margin: 0;
		padding: 0;
		list-style: none;
		--claim-size: 0.875rem;
	}
	li {
		display: grid;
		grid-template-columns: 4.5rem minmax(0, 1fr) auto;
		align-items: center;
		gap: 8px;
		min-height: 44px;
		padding: 4px 10px;
		border: 1px solid #79633c99;
		border-radius: 8px;
		background: #ffffff06;
	}
	.verb {
		color: #dec18a;
		font-size: 0.875rem;
	}
	.target {
		display: flex;
		align-items: center;
		gap: 8px;
		min-width: 0;
		overflow-wrap: anywhere;
		font-weight: 600;
	}
	img {
		width: 32px;
		height: 32px;
		border-radius: 6px;
		object-fit: cover;
	}
	.dot {
		flex: none;
		width: 12px;
		height: 12px;
		border: 1px solid #ffffff50;
		border-radius: 50%;
	}
	.camp {
		padding: 2px 6px;
		border-radius: 6px;
		background: #345440;
		color: #e0f1e3;
		font-size: 0.875rem;
		font-weight: 600;
	}
	.camp.bad {
		background: #803c35;
		color: #fff0eb;
	}
	.note,
	p {
		color: #c8c1b4;
		font-size: 0.875rem;
	}
	p {
		margin: 6px 0 0;
		line-height: 1.6;
	}
</style>
