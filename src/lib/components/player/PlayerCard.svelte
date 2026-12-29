<script lang="ts">
	import { useI18n } from '$lib/i18n';
	import type { Player } from '$lib/types/game';
	import { playerColors } from '$lib/utils/player-colors';

	const t = useI18n();
	/** 大廳裡的一位玩家；只顯示狀態，自己的操作在選角區與底部的下一步 */
	let {
		player,
		isCurrentUser = false,
		gameStatus = 'waiting',
		autoAssignRolesAndColors = false,
		onKick
	}: {
		player: Player;
		isCurrentUser?: boolean;
		gameStatus?: string;
		autoAssignRolesAndColors?: boolean;
		onKick?: () => void;
	} = $props();

	// 使用黃金角度分散顏色，讓每位玩家的頭像底色穩定且不同
	const avatarColor = $derived(`hsl(${(player.userId * 137.508) % 360}, 65%, 40%)`);
	const selecting = $derived(gameStatus === 'selecting');
	/** 自選角色的等待階段還沒有可準備的事，不顯示狀態 */
	const status = $derived(
		selecting
			? player.isReady
				? $t.playerCard.locked
				: $t.playerCard.choosing
			: autoAssignRolesAndColors
				? player.isReady
					? $t.playerCard.ready
					: $t.playerCard.notReady
				: null
	);
	const color = $derived(player.color && playerColors[player.color] ? player.color : null);
</script>

<div class="player-card" class:is-current-user={isCurrentUser} data-testid="player-item">
	<div class="player-avatar" style:background={player.avatar ? 'transparent' : avatarColor}>
		{#if player.avatar}
			<img src={player.avatar} alt={$t.common.avatarAlt(player.nickname)} />
		{:else}
			{(player.nickname || '?').charAt(0).toUpperCase()}
		{/if}
	</div>
	<div class="details">
		<div class="name-row">
			<span class="player-name">{player.nickname}</span>
			{#if isCurrentUser}<span class="tag">{$t.roomHeader.you}</span>{/if}
			{#if player.isHost}<span class="tag host-badge">{$t.playerCard.host}</span>{/if}
		</div>
		{#if status || color}
			<div class="status-row">
				{#if status}
					<span class:lock-status={selecting} class:locked={player.isReady}
						>{player.isReady ? '✓ ' : ''}{status}</span
					>
				{/if}
				{#if color}
					<span class="color">
						<span class="dot" style:background={playerColors[color]}></span>
						{$t.common.colorLabel(color)}
					</span>
				{/if}
			</div>
		{/if}
	</div>
	{#if onKick && !isCurrentUser && gameStatus === 'waiting'}
		<button
			type="button"
			class="kick-btn"
			onclick={onKick}
			aria-label={$t.playerCard.kick}
			title={$t.playerCard.kick}
		>
			<svg
				xmlns="http://www.w3.org/2000/svg"
				width="18"
				height="18"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				stroke-width="2"
				stroke-linecap="round"
				stroke-linejoin="round"
				aria-hidden="true"
			>
				<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path>
				<circle cx="9" cy="7" r="4"></circle>
				<line x1="17" y1="8" x2="22" y2="13"></line>
				<line x1="22" y1="8" x2="17" y2="13"></line>
			</svg>
		</button>
	{/if}
</div>

<style>
	.player-card {
		display: flex;
		align-items: center;
		gap: 10px;
		min-width: 0;
		min-height: 60px;
		padding: 6px 12px;
		border: 1px solid #ffffff24;
		border-radius: 12px;
		background: #ffffff0f;
		color: #f5f1e8;
	}
	.is-current-user {
		border-color: #c6a664;
		background: #463a27;
	}
	.player-avatar {
		display: grid;
		flex: none;
		place-items: center;
		width: 40px;
		height: 40px;
		overflow: hidden;
		border: 1px solid #ffffff40;
		border-radius: 50%;
		color: #fff;
		font-size: 1.0625rem;
		font-weight: 700;
	}
	img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.details {
		flex: 1;
		min-width: 0;
	}
	.name-row,
	.status-row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 2px 8px;
	}
	.player-name {
		min-width: 0;
		font-size: 1.0625rem;
		font-weight: 600;
		line-height: 1.35;
		overflow-wrap: anywhere;
	}
	.tag {
		padding: 0 6px;
		border: 1px solid #c6a66480;
		border-radius: 6px;
		color: #dec18a;
		font-size: 0.75rem;
		font-weight: 600;
	}
	.host-badge {
		border-color: transparent;
		background: #c6a664;
		color: #1c1b19;
	}
	.status-row {
		color: #c8c1b4;
		font-size: 0.8125rem;
	}
	.locked {
		color: var(--claim-genuine);
	}
	.color {
		display: inline-flex;
		align-items: center;
		gap: 5px;
	}
	.dot {
		width: 11px;
		height: 11px;
		border: 1px solid #ffffff70;
		border-radius: 50%;
	}
	.kick-btn {
		display: grid;
		flex: none;
		place-items: center;
		width: 44px;
		height: 44px;
		margin-right: -8px;
		border: 0;
		border-radius: 8px;
		background: transparent;
		color: #e58b80;
		cursor: pointer;
	}
	.kick-btn:hover {
		background: #ffffff14;
	}
	.kick-btn:focus-visible {
		outline: 2px solid #f4e5b1;
	}
</style>
