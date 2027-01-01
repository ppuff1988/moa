<script lang="ts">
	import { useI18n } from '$lib/i18n';
	import ClaimBadge from '$lib/components/game/ClaimBadge.svelte';
	import type { ResultPlayer } from '$lib/types/final-result';
	import type { ReviewRound } from '$lib/types/game-history';
	import { emptyNote, hasClaim, roundClaim, zodiacImage } from '$lib/utils/discussion';

	const t = useI18n();
	/** 結束後回看一輪的私人筆記，並列出每位玩家的真實角色，對照當時的判斷 */
	let { round, players, selfId }: { round: ReviewRound; players: ResultPlayer[]; selfId: number } =
		$props();

	const roles = $derived(new Map(players.map(({ id, roleName }) => [Number(id), roleName])));
	const rows = $derived(
		round.players
			.map((player) => ({
				...player,
				note:
					round.notes.find((note) => note.subjectPlayerId === player.playerId) ??
					emptyNote(player.playerId)
			}))
			// 自己的角色不需要判斷，有寫說法才列出
			.filter(({ playerId, note }) => playerId !== selfId || hasClaim(note, round.artifacts))
	);
	const memos = $derived(
		round.players.flatMap((player) => {
			const memo = round.notes.find((note) => note.subjectPlayerId === player.playerId)?.memo;
			return memo ? [{ ...player, memo }] : [];
		})
	);
</script>

{#snippet person(nickname: string, colorCode: string | null, self: boolean)}
	<span class="person"
		><span class="dot" style:background={colorCode ?? '#aaa'}></span><span
			>{nickname}{self ? $t.notes.selfSuffix : ''}</span
		></span
	>
{/snippet}

{#if round.notes.length === 0}
	<p>{$t.gameHistory.noNotes}</p>
{:else}
	<table>
		<thead>
			<tr>
				<th scope="col" class="player">{$t.gameHistory.playerAndRole}</th>
				{#each round.artifacts as { id, animal } (id)}
					<th scope="col"><img src={zodiacImage(animal)} alt="" />{$t.names.animal(animal)}</th>
				{/each}
				<th scope="col" class="judgment">{$t.gameHistory.judgment}</th>
			</tr>
		</thead>
		<tbody>
			{#each rows as { playerId, nickname, colorCode, note } (playerId)}
				{@const wholeRound = roundClaim(note)}
				<tr>
					<th scope="row" class="player">
						{@render person(nickname, colorCode, playerId === selfId)}
						<span class="role"
							>{$t.names.role(roles.get(playerId) ?? $t.finalResult.unknownRole)}</span
						>
					</th>
					{#if wholeRound}
						<!-- 代表整輪的說法，橫跨四格才不會看成在說某一個獸首 -->
						<td colspan={round.artifacts.length}><ClaimBadge claim={wholeRound} wholeRound /></td>
					{:else}
						{#each round.artifacts as { id } (id)}
							{@const claim = note.artifactClaims[id]}
							<td class={claim}>{claim ? $t.discussion.claims[claim] : '–'}</td>
						{/each}
					{/if}
					<td class={note.alignment}
						>{note.roleGuess
							? $t.names.role(note.roleGuess)
							: $t.notes.alignments[note.alignment]}</td
					>
				</tr>
			{/each}
		</tbody>
	</table>
	{#if memos.length > 0}
		<h4>{$t.gameHistory.memos}</h4>
		<ul>
			{#each memos as { playerId, nickname, colorCode, memo } (playerId)}
				<li>
					{@render person(nickname, colorCode, playerId === selfId)}
					<span class="memo">{memo}</span>
				</li>
			{/each}
		</ul>
	{/if}
{/if}

<style>
	table {
		width: 100%;
		table-layout: fixed;
		border: 1px solid #79633c80;
		border-spacing: 0;
		--claim-size: 0.8125rem;
		border-radius: 8px;
		overflow: clip;
		font-size: 0.875rem;
	}
	th,
	td {
		padding: 8px 2px;
		border-bottom: 1px solid #79633c55;
		color: #c8c1b4;
		font-weight: 600;
		line-height: 1.35;
		text-align: center;
		vertical-align: middle;
		overflow-wrap: anywhere;
	}
	tbody tr:last-child > * {
		border-bottom: 0;
	}
	thead th {
		border-bottom-color: #79633c;
		background: #2e2a23;
		color: #dec18a;
		font-size: 0.8125rem;
		vertical-align: bottom;
	}
	.player {
		width: 31%;
		padding-left: 10px;
		text-align: left;
	}
	.judgment {
		width: 18%;
	}
	img {
		display: block;
		width: 30px;
		height: 30px;
		margin: 0 auto 3px;
		border-radius: 6px;
		object-fit: cover;
	}
	.person {
		display: flex;
		align-items: baseline;
		gap: 6px;
		color: #f5efe6;
		font-weight: 600;
	}
	.dot {
		flex: none;
		width: 10px;
		height: 10px;
		border: 1px solid #ffffff50;
		border-radius: 50%;
	}
	.role {
		display: block;
		padding-left: 16px;
		font-size: 0.8125rem;
		font-weight: 400;
	}
	.genuine,
	.good {
		color: var(--claim-genuine);
	}
	.fake,
	.bad {
		color: var(--claim-fake);
	}
	.unable {
		color: var(--claim-unable);
	}
	/* 英文的說法較長，縮小文字並讓出玩家欄的寬度，避免切斷單字 */
	td:lang(en),
	thead th:lang(en) {
		padding-inline: 1px;
		font-size: 0.6875rem;
		letter-spacing: -0.01em;
		overflow-wrap: normal;
	}
	.player:lang(en) {
		width: 25%;
		padding-left: 6px;
	}
	.role:lang(en) {
		padding-left: 0;
		font-size: 0.75rem;
	}
	.judgment:lang(en) {
		width: 19%;
	}
	@media (max-width: 350px) {
		td:lang(en),
		thead th:lang(en) {
			font-size: 0.5625rem;
		}
	}
	h4 {
		margin: 18px 0 8px;
		font-size: 1rem;
		font-weight: 600;
	}
	ul {
		display: grid;
		gap: 6px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li {
		display: grid;
		gap: 3px;
		padding: 8px 10px;
		border: 1px solid #79633c80;
		border-radius: 8px;
		font-size: 0.875rem;
	}
	.memo {
		color: #d8d0c3;
		line-height: 1.55;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}
	p {
		margin: 0;
		color: #c8c1b4;
		font-size: 0.875rem;
	}
</style>
