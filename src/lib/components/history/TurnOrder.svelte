<script lang="ts">
	import { useI18n } from '$lib/i18n';
	import type { HistoryPlayer } from '$lib/types/action-history';

	const t = useI18n();
	/** 一輪的行動順序，標示本人的位置 */
	let { players, selfId, label }: { players: HistoryPlayer[]; selfId: number; label: string } =
		$props();
</script>

<ol aria-label={label}>
	{#each players as player (player.playerId)}
		<li class:self={player.playerId === selfId}>
			<span class="position">{player.position}</span>
			<span class="dot" style:background={player.colorCode ?? '#aaa'}></span>
			<span class="name"
				>{player.nickname}{player.playerId === selfId ? $t.notes.selfSuffix : ''}</span
			>
		</li>
	{/each}
</ol>

<style>
	ol {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 4px 12px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li {
		display: flex;
		align-items: center;
		gap: 6px;
		min-width: 0;
		padding: 4px 8px;
		border-radius: 6px;
		font-size: 0.875rem;
	}
	.self {
		background: #463a27;
		font-weight: 600;
	}
	.position {
		min-width: 0.75rem;
		color: #dec18a;
		font-weight: 600;
	}
	.dot {
		flex: none;
		width: 10px;
		height: 10px;
		border: 1px solid #ffffff50;
		border-radius: 50%;
	}
	.name {
		min-width: 0;
		overflow-wrap: anywhere;
	}
</style>
