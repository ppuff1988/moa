<script lang="ts">
	import { onMount } from 'svelte';
	import { useI18n } from '$lib/i18n';
	import { fetchGameHistory } from '$lib/services/gameHistoryService';
	import type { GameHistoryItem } from '$lib/types/game-history';
	import { groupByDay } from '$lib/utils/game-history';

	const t = useI18n();
	/** 打完的對局，依日期分組；選了一場由外層決定如何顯示 */
	let { onselect }: { onselect: (game: GameHistoryItem) => void } = $props();

	let games = $state<GameHistoryItem[]>([]);
	let nextBefore = $state<string | null>(null);
	let status = $state<'loading' | 'ready' | 'failed'>('loading');
	let mounted = true;
	const days = $derived(groupByDay(games));

	async function load() {
		status = 'loading';
		try {
			const page = await fetchGameHistory(nextBefore);
			if (!mounted) return;
			games = [...games, ...page.games];
			nextBefore = page.nextBefore;
			status = 'ready';
		} catch (error) {
			if (!mounted) return;
			console.error('載入對局紀錄失敗:', error);
			status = 'failed';
		}
	}

	onMount(() => {
		void load();
		return () => {
			mounted = false;
		};
	});
</script>

{#each days as { key, date, label, games: played }, index (key)}
	<section>
		<h3>
			<span
				>{label === 'date'
					? date
						? $t.gameHistory.day(date)
						: $t.userStats.unknownDate
					: $t.gameHistory[label]}</span
			>
			<!-- 還有更早的對局沒載入時，最後一天的場數還不完整 -->
			{#if !nextBefore || index < days.length - 1}
				<span class="count">{$t.userStats.games(played.length)}</span>
			{/if}
		</h3>
		<ul>
			{#each played as game (game.gameId)}
				<li>
					<button type="button" class="game" onclick={() => onselect(game)}>
						<span class="result" class:won={game.won}
							>{$t.names.gameResult(game.won ? '勝利' : '失敗')}</span
						>
						<span class="copy">
							<span class="role"
								><strong>{$t.names.role(game.roleName)}</strong>
								<span class="score">{$t.userStats.points(game.score)}</span></span
							>
							<span class="meta"
								><span class="camp {game.camp}" aria-hidden="true"></span>{$t.common.camps[
									game.camp
								]} · {$t.gameHistory.playerCount(game.playerCount)}</span
							>
						</span>
						{#if game.finishedAt}
							<time datetime={game.finishedAt}
								>{$t.gameHistory.time(new Date(game.finishedAt))}</time
							>
						{/if}
						<span class="arrow" aria-hidden="true"></span>
					</button>
				</li>
			{/each}
		</ul>
	</section>
{/each}

{#if status === 'loading'}
	<p role="status">{$t.gameHistory.loading}</p>
{:else if status === 'failed'}
	<p role="alert">{$t.gameHistory.loadFailed}</p>
	<button type="button" class="btn-quiet" onclick={load}>{$t.userStats.reload}</button>
{:else if games.length === 0}
	<p>{$t.userStats.noGames}</p>
{:else if nextBefore}
	<button type="button" class="btn-quiet" onclick={load}>{$t.gameHistory.showEarlier}</button>
{/if}

<style>
	section {
		margin-bottom: 20px;
	}
	h3 {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 8px;
		margin: 0;
		padding-bottom: 6px;
		border-bottom: 1px solid #79633c80;
		color: #dec18a;
		font-size: 0.875rem;
		font-weight: 600;
	}
	.count {
		color: #c8c1b4;
		font-size: 0.8125rem;
		font-weight: 400;
	}
	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li {
		border-bottom: 1px solid #ffffff17;
	}
	.game {
		display: flex;
		align-items: center;
		gap: 12px;
		width: 100%;
		min-height: 72px;
		padding: 8px 0;
		border: 0;
		background: transparent;
		color: inherit;
		font: inherit;
		text-align: left;
		cursor: pointer;
	}
	.game:hover {
		background: #dec18a0c;
	}
	.game:focus-visible {
		outline: 2px solid #dec18a;
		outline-offset: 2px;
	}
	.result {
		flex: none;
		min-width: 46px;
		padding: 6px 4px;
		border: 1px solid #a9433b99;
		border-radius: 5px;
		background: #2b1e1b;
		color: #e6b3ac;
		font-size: 0.8125rem;
		font-weight: 700;
		text-align: center;
	}
	.result.won {
		border-color: #dec18a80;
		background: #302819;
		color: #ead99f;
	}
	.copy {
		display: grid;
		flex: 1;
		gap: 4px;
		min-width: 0;
	}
	.role {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0 8px;
	}
	strong {
		font-size: 1.0625rem;
		font-weight: 650;
	}
	.score {
		color: #ead99f;
		font-size: 0.875rem;
	}
	.meta,
	time,
	p {
		color: #c8c1b4;
		font-size: 0.8125rem;
	}
	time {
		flex: none;
		font-size: 0.875rem;
		font-variant-numeric: tabular-nums;
	}
	p {
		margin: 12px 0;
	}
	.camp {
		display: inline-block;
		width: 9px;
		height: 9px;
		margin-right: 6px;
		border: 1px solid #ffffff4d;
		border-radius: 2px;
		background: var(--camp-good-bg);
	}
	.camp.bad {
		background: var(--camp-bad-bg);
	}
	.arrow {
		flex: none;
		width: 9px;
		height: 9px;
		margin-right: 4px;
		border: solid #dec18a;
		border-width: 2px 2px 0 0;
		transform: rotate(45deg);
	}
	.btn-quiet {
		width: 100%;
	}
</style>
