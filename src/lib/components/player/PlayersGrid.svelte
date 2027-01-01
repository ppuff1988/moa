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
	export let onKickPlayer: ((userId: number) => void) | undefined;
	/** 可以邀請時才傳入；在名單最後顯示邀請朋友 */
	export let onInvite: (() => void) | undefined = undefined;
	export let openSeats = 0;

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
	<h2 class="section-title">{$t.lobby.players(players.length)}</h2>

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
		{#if onInvite}
			<button type="button" class="invite-card" on:click={onInvite}>
				<span class="invite-icon" aria-hidden="true">
					<svg
						width="20"
						height="20"
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						stroke-width="2"
						stroke-linecap="round"
						stroke-linejoin="round"
					>
						<circle cx="9" cy="7" r="4"></circle>
						<path d="M2 21v-2a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2M19 8v6M16 11h6"></path>
					</svg>
				</span>
				<span class="invite-label">{$t.invite.heading}</span>
				<span class="open-seats">{$t.invite.openSeats(openSeats)}</span>
			</button>
		{/if}
	</div>
</div>

<style>
	.players-section {
		margin-bottom: 1rem;
		width: 100%;
	}

	.section-title {
		color: hsl(var(--foreground));
		font-size: 1.125rem;
		font-weight: 600;
		margin-bottom: 0.625rem;
		text-shadow: 0 2px 4px hsl(var(--background) / 0.8);
	}

	.players-grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
		gap: 0.5rem;
	}

	.invite-card {
		display: flex;
		align-items: center;
		gap: 10px;
		min-width: 0;
		min-height: 60px;
		padding: 6px 12px;
		border: 1.5px dashed #c6a664;
		border-radius: 12px;
		background: #c6a66414;
		color: #dec18a;
		text-align: left;
		cursor: pointer;
	}
	.invite-card:hover {
		background: #c6a6642e;
	}
	.invite-card:focus-visible {
		outline: 2px solid #f4e5b1;
		outline-offset: 2px;
	}
	.invite-icon {
		display: grid;
		flex: none;
		place-items: center;
		width: 40px;
		height: 40px;
		border-radius: 50%;
		background: #c6a6642e;
	}
	.invite-label {
		flex: 1;
		font-size: 1.0625rem;
		font-weight: 700;
	}
	.open-seats {
		color: #c8c1b4;
		font-size: 0.875rem;
	}

	@media (max-width: 768px) {
		.players-grid {
			grid-template-columns: minmax(0, 1fr);
		}
	}
</style>
