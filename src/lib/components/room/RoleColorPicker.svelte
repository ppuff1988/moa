<script lang="ts">
	import { useI18n } from '$lib/i18n';
	import { playerColors } from '$lib/utils/player-colors';

	const t = useI18n();
	/** 選自己的角色與籌碼顏色；只回報選擇，鎖定由外層處理。鎖定後只顯示結果 */
	let {
		roles,
		loadFailed = false,
		roleId,
		color,
		takenColors,
		locked,
		onrole,
		oncolor,
		onretry
	}: {
		roles: Array<{ id: number; name: string }>;
		loadFailed?: boolean;
		roleId: number | null;
		color: string | null;
		/** 已被其他玩家鎖定的顏色，以及是誰選的 */
		takenColors: Record<string, string>;
		locked: boolean;
		onrole: (roleId: number) => void;
		oncolor: (color: string) => void;
		onretry: () => void;
	} = $props();

	const roleName = $derived(roles.find((role) => role.id === roleId)?.name);
</script>

<section class="picker" aria-label={$t.lobbyPick.heading}>
	{#if locked}
		<h2>{$t.lobbyPick.yourChoice}</h2>
		<p class="choice">
			{#if roleName}<strong>{$t.names.role(roleName)}</strong>{/if}
			{#if color}
				<span class="dot" style:background={playerColors[color]}></span>
				{$t.common.colorLabel(color)}
			{/if}
		</p>
	{:else}
		<h2 id="pick-role">{$t.playerCard.chooseRole}</h2>
		{#if loadFailed}
			<p role="alert">{$t.playerCard.loadRolesFailed}</p>
			<button type="button" class="option" onclick={onretry}>{$t.lobbyPick.retry}</button>
		{:else if roles.length === 0}
			<p role="status">{$t.common.loading}</p>
		{:else}
			<div class="options roles" role="group" aria-labelledby="pick-role">
				{#each roles as role (role.id)}
					<button
						type="button"
						class="option"
						class:chosen={roleId === role.id}
						aria-pressed={roleId === role.id}
						onclick={() => onrole(role.id)}>{$t.names.role(role.name)}</button
					>
				{/each}
			</div>
		{/if}

		<h2 id="pick-color">{$t.playerCard.chooseColor}</h2>
		<div class="options colors" role="group" aria-labelledby="pick-color">
			{#each Object.entries(playerColors) as [name, code] (name)}
				{@const owner = takenColors[name]}
				<button
					type="button"
					class="option"
					class:chosen={color === name}
					aria-pressed={color === name}
					disabled={Boolean(owner)}
					onclick={() => oncolor(name)}
				>
					<span class="dot" style:background={code}></span>
					<span class="name">
						{$t.common.colorLabel(name)}
						{#if owner}<small>{owner}</small>{/if}
					</span>
				</button>
			{/each}
		</div>
	{/if}
</section>

<style>
	.picker {
		display: grid;
		gap: 10px;
		margin-bottom: 1rem;
		padding: 12px;
		border: 1px solid var(--panel-border);
		border-radius: 12px;
		background: var(--panel-bg);
		color: #f5f1e8;
	}
	h2,
	p {
		margin: 0;
	}
	h2 {
		color: #dec18a;
		font-size: 1rem;
		font-weight: 700;
	}
	.choice {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.choice strong {
		margin-right: 8px;
		font-size: 1.125rem;
	}
	.options {
		display: grid;
		gap: 8px;
		grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
	}
	.option {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 8px;
		min-width: 0;
		min-height: 48px;
		padding: 6px 10px;
		border: 1px solid #79633c;
		border-radius: 8px;
		background: #ffffff06;
		color: #f5f1e8;
		font-size: 0.9375rem;
		line-height: 1.25;
		cursor: pointer;
	}
	.colors .option {
		justify-content: flex-start;
	}
	.chosen {
		border-color: #c6a664;
		background: #c6a664;
		color: #1c1b19;
		font-weight: 700;
	}
	.option:disabled {
		border-color: #ffffff1f;
		color: #a9a294;
		cursor: not-allowed;
	}
	.option:disabled .dot {
		opacity: 0.45;
	}
	.option:focus-visible {
		outline: 2px solid #f4e5b1;
		outline-offset: 2px;
	}
	.dot {
		flex: none;
		width: 16px;
		height: 16px;
		border: 1px solid #ffffff70;
		border-radius: 50%;
	}
	.name {
		min-width: 0;
		text-align: left;
	}
	small {
		display: block;
		max-width: 100%;
		overflow: hidden;
		font-size: 0.75rem;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	@media (max-width: 768px) {
		.options {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
		/* 八種顏色排成兩列，角色與顏色才能同時看到 */
		.colors {
			grid-template-columns: repeat(4, minmax(0, 1fr));
		}
		.colors .option {
			flex-direction: column;
			justify-content: center;
			gap: 4px;
			min-height: 60px;
			padding: 6px 4px;
			font-size: 0.875rem;
		}
		.name {
			max-width: 100%;
			text-align: center;
		}
	}
</style>
