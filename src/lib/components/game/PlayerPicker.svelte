<script lang="ts">
	import { useI18n } from '$lib/i18n';
	import type { Player } from '$lib/types/game';

	const t = useI18n();
	/**
	 * 列出玩家供點選；只回報點了誰，不處理送出。
	 * 有 value 時是單選（可改選）；沒有 value 時每個按鈕就是一個動作。
	 * 已知陣營的玩家直接顯示結果，不能再選。
	 */
	let {
		label,
		players,
		value,
		knownCamps = {},
		onchange
	}: {
		label: string;
		players: Array<Pick<Player, 'id' | 'nickname' | 'colorCode'>>;
		value?: number | null;
		knownCamps?: Record<number, string>;
		onchange?: (playerId: number) => void;
	} = $props();
</script>

<div class="players" role="group" aria-label={label}>
	{#each players as player (player.id)}
		{@const id = Number(player.id)}
		{@const chosen = value === id}
		{@const camp = knownCamps[id]}
		{#if camp}
			<div class="player-btn-inline identified">
				<span class="dot" style:background={player.colorCode ?? '#aaa'}></span>
				<span class="player-name">{player.nickname}</span>
				<span class="camp-tag" class:bad={camp !== 'good'}
					>{camp === 'good' ? $t.skill.good : $t.skill.bad}</span
				>
			</div>
		{:else}
			<button
				type="button"
				class="player-btn-inline"
				class:chosen
				aria-pressed={value === undefined ? undefined : chosen}
				onclick={() => onchange?.(id)}
			>
				<span class="dot" style:background={player.colorCode ?? '#aaa'}></span>
				<span class="player-name">{player.nickname}</span>
				{#if chosen}<span aria-hidden="true">✓</span>{/if}
			</button>
		{/if}
	{/each}
</div>

<style>
	.players {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(max(200px, 34%), 1fr));
		gap: 8px;
	}
	.player-btn-inline {
		display: flex;
		align-items: center;
		gap: 8px;
		min-width: 0;
		min-height: 48px;
		padding: 6px 12px;
		border: 1px solid #79633c;
		border-radius: 8px;
		background: #24221e;
		color: #f5f1e8;
		font-size: 0.9375rem;
		text-align: left;
	}
	button {
		cursor: pointer;
	}
	.identified {
		flex-wrap: wrap;
		gap: 2px 8px;
		border-color: #79633c66;
	}
	.chosen {
		border-color: #c6a664;
		background: #c6a664;
		color: #1c1b19;
		font-weight: 600;
	}
	button:focus-visible {
		outline: 2px solid #f4e5b1;
		outline-offset: 2px;
	}
	.dot {
		flex: none;
		width: 12px;
		height: 12px;
		border: 1px solid #ffffff50;
		border-radius: 50%;
	}
	.player-name {
		flex: 1;
		min-width: 0;
		overflow-wrap: anywhere;
	}
	.camp-tag {
		padding: 1px 6px;
		border-radius: 6px;
		background: var(--camp-good-bg);
		color: var(--camp-good);
		font-size: 0.75rem;
		font-weight: 600;
	}
	.camp-tag.bad {
		background: var(--camp-bad-bg);
		color: var(--camp-bad);
	}
	@media (max-width: 768px) {
		.players {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
		/* 兩欄排列時放不下名字與結果，結果移到名字下方 */
		.identified .player-name {
			flex-basis: calc(100% - 20px);
		}
		.identified .camp-tag {
			margin-left: 20px;
		}
	}
</style>
