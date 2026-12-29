<script lang="ts">
	import { useI18n } from '$lib/i18n';
	import type { DiscussionData } from '$lib/types/discussion';
	import type { NoteEntry } from '$lib/stores/discussionNotes';
	import ClaimBadge from './ClaimBadge.svelte';
	import { zodiacImage } from '$lib/utils/discussion';

	const t = useI18n();
	let { data, entries }: { data: DiscussionData; entries: Record<string, NoteEntry> } = $props();
	const players = $derived(
		[...data.players].sort((a, b) => (a.actionPosition ?? 99) - (b.actionPosition ?? 99))
	);
</script>

{#snippet result(claim: DiscussionData['myClaims'][number] | undefined, emptyLabel: string)}
	{#if claim}
		<ClaimBadge {claim} />
	{:else}
		<span class="empty" role="img" aria-label={emptyLabel}>－</span>
	{/if}
{/snippet}

<!-- 所有人對四個獸首的說法放在同一張表，直接上下比較 -->
<table aria-label={$t.discussion.byArtifact}>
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
			{@const isSelf = player.playerId === data.ownerPlayerId}
			<tr class:self={isSelf}>
				<th scope="row">
					<span class="name"
						><span class="dot" style:background={player.colorCode ?? '#aaa'}
						></span>{player.nickname}{isSelf ? $t.notes.selfSuffix : ''}</span
					>
					<small
						>{player.actionPosition
							? $t.discussion.actionPosition(player.actionPosition)
							: $t.discussion.notActed}</small
					>
				</th>
				{#if note?.claimedAttacked}
					<td colspan={data.artifacts.length}><ClaimBadge claim="attacked" /></td>
				{:else}
					{#each data.artifacts as artifact (artifact.id)}
						<td>{@render result(note?.artifactClaims[artifact.id], $t.discussion.notRecorded)}</td>
					{/each}
				{/if}
			</tr>
		{/each}
	</tbody>
</table>

<style>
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
	.dot {
		display: inline-block;
		width: 10px;
		height: 10px;
		margin-right: 6px;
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
