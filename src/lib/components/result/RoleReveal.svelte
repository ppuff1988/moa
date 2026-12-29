<script lang="ts">
	import { useI18n } from '$lib/i18n';
	import type { ResultPlayer } from '$lib/types/final-result';

	const t = useI18n();
	/** 依陣營公開每位玩家的角色，並標示本人 */
	let { players, selfId }: { players: ResultPlayer[]; selfId?: number | string } = $props();
	const camps = $derived(
		(['good', 'bad'] as const).map((camp) => ({
			camp,
			members: players.filter((player) => player.camp === camp)
		}))
	);
</script>

<div class="camps">
	{#each camps as { camp, members } (camp)}
		<section class={camp} aria-label={$t.common.camps[camp]}>
			<h4>{$t.common.camps[camp]}</h4>
			<ul>
				{#each members as player (player.id)}
					{@const isSelf = selfId !== undefined && Number(player.id) === Number(selfId)}
					<li class:self={isSelf}>
						<strong>{$t.names.role(player.roleName ?? $t.finalResult.unknownRole)}</strong>
						<span
							><span class="dot" style:background={player.colorCode ?? '#aaa'}
							></span>{player.nickname}{isSelf ? $t.notes.selfSuffix : ''}</span
						>
					</li>
				{/each}
			</ul>
		</section>
	{/each}
</div>

<style>
	.camps {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		align-items: start;
		gap: 8px;
	}
	section {
		border: 1px solid #79633c66;
		border-radius: 8px;
		overflow: hidden;
	}
	h4 {
		margin: 0;
		padding: 8px 10px;
		font-size: 0.875rem;
		font-weight: 600;
	}
	.good h4 {
		background: var(--camp-good-bg);
		color: var(--camp-good);
	}
	.bad h4 {
		background: var(--camp-bad-bg);
		color: var(--camp-bad);
	}
	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li {
		display: grid;
		padding: 6px 10px;
		overflow-wrap: anywhere;
	}
	li + li {
		border-top: 1px solid #79633c44;
	}
	.self {
		background: #463a27;
	}
	strong {
		font-size: 0.9375rem;
	}
	span {
		color: #c8c1b4;
		font-size: 0.8125rem;
	}
	.dot {
		display: inline-block;
		width: 10px;
		height: 10px;
		margin-right: 6px;
		border: 1px solid #ffffff50;
		border-radius: 50%;
	}
</style>
