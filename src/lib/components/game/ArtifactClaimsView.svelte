<script lang="ts">
	import { onMount } from 'svelte';
	import { useI18n } from '$lib/i18n';
	import type { DiscussionData } from '$lib/types/discussion';
	import type { NoteEntry } from '$lib/stores/discussionNotes';
	import ClaimBadge from './ClaimBadge.svelte';
	import { roundClaim, zodiacImage } from '$lib/utils/discussion';

	const t = useI18n();
	let { data, entries }: { data: DiscussionData; entries: Record<string, NoteEntry> } = $props();
	const players = $derived(
		[...data.players].sort((a, b) => (a.actionPosition ?? 99) - (b.actionPosition ?? 99))
	);
	let table: HTMLTableElement;
	let path = $state('');

	/** 依行動順序把每個人說的那一格連起來；沒有記錄的人略過。列高隨姓名長度改變，所以量實際位置 */
	function connect() {
		const origin = table.getBoundingClientRect();
		const claims = [...table.querySelectorAll('.said > *')].map((claim) => ({
			row: claim.closest('tr'),
			box: claim.getBoundingClientRect()
		}));
		path = claims
			.slice(1)
			.map(({ row, box }, index) => {
				const { row: lastRow, box: last } = claims[index];
				// 同一個人說了兩個獸首時，兩格左右相連
				const [x1, y1, x2, y2] =
					row === lastRow
						? [last.right, last.top + last.height / 2, box.left, box.top + box.height / 2]
						: [last.left + last.width / 2, last.bottom, box.left + box.width / 2, box.top];
				return `M${x1 - origin.left} ${y1 - origin.top}L${x2 - origin.left} ${y2 - origin.top}`;
			})
			.join('');
	}
	// 筆記或語言改變、畫面更新後重新連線
	$effect(() => {
		void entries;
		void players;
		void $t;
		connect();
	});
	onMount(() => {
		const observer = new ResizeObserver(connect);
		observer.observe(table);
		return () => observer.disconnect();
	});
</script>

{#snippet result(claim: DiscussionData['myClaims'][number] | undefined, emptyLabel: string)}
	{#if claim}
		<ClaimBadge {claim} />
	{:else}
		<span class="empty" role="img" aria-label={emptyLabel}>－</span>
	{/if}
{/snippet}

<!-- 所有人對四個獸首的說法放在同一張表，直接上下比較 -->
<div class="claims">
	<table aria-label={$t.discussion.byArtifact} bind:this={table}>
		<thead>
			<tr>
				<th scope="col">{$t.common.player}</th>
				{#each data.artifacts as artifact (artifact.id)}
					<th scope="col">
						<img src={zodiacImage(artifact.animal)} alt="" />
						{$t.names.animal(artifact.animal)}
					</th>
				{/each}
			</tr>
		</thead>
		<tbody>
			<tr class="mine">
				<th scope="row">{$t.discussion.myIdentification}</th>
				{#each data.artifacts as artifact (artifact.id)}
					<td>{@render result(data.myClaims[artifact.id], $t.discussion.notIdentified)}</td>
				{/each}
			</tr>
			{#each players as player (player.playerId)}
				{@const note = entries[`${data.round}:${player.playerId}`]?.note}
				{@const round = note ? roundClaim(note) : null}
				{@const isSelf = player.playerId === data.ownerPlayerId}
				<tr class:self={isSelf}>
					<th scope="row">
						<span class="player-cell">
							<span class="dot" style:background={player.colorCode ?? '#aaa'}></span>
							<span>
								<span class="name">{player.nickname}{isSelf ? $t.notes.selfSuffix : ''}</span>
								<small
									>{player.actionPosition
										? $t.discussion.actionOrder(player.actionPosition)
										: $t.discussion.notActed}</small
								>
							</span>
						</span>
					</th>
					{#if round}
						<td class="said" colspan={data.artifacts.length}
							><ClaimBadge claim={round} wholeRound /></td
						>
					{:else}
						{#each data.artifacts as artifact (artifact.id)}
							{@const claim = note?.artifactClaims[artifact.id]}
							<td class:said={claim}>{@render result(claim, $t.discussion.notRecorded)}</td>
						{/each}
					{/if}
				</tr>
			{/each}
		</tbody>
	</table>
	<svg class="line" aria-hidden="true"><path d={path} /></svg>
</div>

<style>
	.claims {
		position: relative;
	}
	.line {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		fill: none;
		stroke: #c6a664;
		stroke-width: 2;
		stroke-linecap: round;
		pointer-events: none;
	}
	table {
		width: 100%;
		table-layout: fixed;
		border-collapse: separate;
		border-spacing: 0;
		border: 1px solid #79633c99;
		border-radius: 12px;
		background: #24221ebf;
		overflow: hidden;
	}
	th,
	td {
		padding: 6px 2px;
		border-bottom: 1px solid #ffffff15;
		text-align: center;
		vertical-align: middle;
		font-size: 0.8125rem;
		font-weight: 500;
	}
	tr:last-child > * {
		border-bottom: 0;
	}
	th:first-child {
		width: 31%;
		padding-left: 10px;
		text-align: left;
	}
	thead th {
		color: #c8c1b4;
	}
	img {
		display: block;
		width: 32px;
		height: 32px;
		margin: 0 auto 2px;
		object-fit: cover;
		border-radius: 6px;
	}
	.name {
		display: block;
		overflow-wrap: anywhere;
		font-size: 0.875rem;
		font-weight: 600;
		line-height: 1.3;
	}
	small {
		color: #dec18a;
		font-size: 0.75rem;
		font-weight: 400;
	}
	.player-cell {
		display: grid;
		grid-template-columns: 12px minmax(0, 1fr);
		align-items: center;
		gap: 8px;
	}
	.dot {
		width: 12px;
		height: 12px;
		border: 1px solid #ffffff50;
		border-radius: 50%;
	}
	.self > * {
		background: #463a27;
	}
	.mine > * {
		background: #c6a6641f;
		color: #dec18a;
		font-weight: 600;
	}
	/* 英文結果較長 */
	th:first-child:lang(en) {
		width: 27%;
	}
	.empty {
		color: #c8c1b466;
	}
</style>
