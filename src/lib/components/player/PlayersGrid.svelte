<script lang="ts">
	import PlayerCard from './PlayerCard.svelte';
	import { useI18n } from '$lib/i18n';
	import type { Player } from '$lib/types/game';

	const t = useI18n();

	export let players: Player[];
	export let currentUserId: number | undefined;
	export let isHost: boolean;
	export let gameStatus: string;
	export let autoAssignRolesAndColors: boolean = false;
	/** 公開房房主才有；開啟本房封鎖名單 */
	export let onOpenBlockList: (() => void) | undefined = undefined;
	export let onKickPlayer: ((userId: number) => void) | undefined;

	// 排序玩家列表：當前玩家排第一，其他玩家保持原順序
	$: sortedPlayers = [...players].sort((a, b) => {
		// 如果 a 是當前玩家，排在前面
		if (a.userId === currentUserId) return -1;
		// 如果 b 是當前玩家，排在前面
		if (b.userId === currentUserId) return 1;
		// 其他玩家保持原順序
		return 0;
	});
</script>

<div class="players-section" data-testid="players-section">
	<div class="section-header">
		<h2 class="section-title">{$t.lobby.players(players.length)}</h2>
		{#if onOpenBlockList}
			<button type="button" class="btn-text" on:click={onOpenBlockList}>
				{$t.blockList.heading}
			</button>
		{/if}
	</div>

	<div class="players-grid" data-testid="players-grid">
		{#each sortedPlayers as player (player.userId)}
			<PlayerCard
				{player}
				isCurrentUser={player.userId === currentUserId}
				onKick={isHost && player.userId !== currentUserId && onKickPlayer
					? () => onKickPlayer(player.userId)
					: undefined}
				{gameStatus}
				{autoAssignRolesAndColors}
			/>
		{/each}
	</div>
</div>

<style>
	.players-section {
		margin-bottom: 1rem;
		width: 100%;
	}

	.section-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		margin-bottom: 0.625rem;
	}

	.section-title {
		color: hsl(var(--foreground));
		font-size: 1.125rem;
		font-weight: 600;
		text-shadow: 0 2px 4px hsl(var(--background) / 0.8);
	}

	.players-grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
		gap: 0.5rem;
	}

	@media (max-width: 768px) {
		.players-grid {
			grid-template-columns: minmax(0, 1fr);
		}
	}
</style>
