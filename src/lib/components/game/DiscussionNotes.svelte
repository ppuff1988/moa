<script lang="ts">
	import { useI18n } from '$lib/i18n';
	import { resolveText } from '$lib/i18n/display-text';
	import DiscussionDialog from './DiscussionDialog.svelte';
	import { alignmentOptions, claimOptions, emptyNote, zodiacImage } from '$lib/utils/discussion';
	import type {
		DiscussionData,
		DiscussionPlayer,
		NoteChange,
		ArtifactClaim
	} from '$lib/types/discussion';
	import type { NoteEntry } from '$lib/stores/discussionNotes';
	const t = useI18n();
	let {
		data,
		players,
		entries,
		expanded = $bindable(null),
		onedit,
		onretry,
		onresolve
	}: {
		data: DiscussionData;
		players: DiscussionPlayer[];
		entries: Record<string, NoteEntry>;
		expanded: number | null;
		onedit: (id: number, change: NoteChange, debounce?: boolean) => void;
		onretry: (id: number) => void;
		onresolve: (id: number, choice: 'cloud' | 'mine') => void;
	} = $props();
	let choosing: { player: DiscussionPlayer; artifact: { id: number; animal: string } } | null =
		$state(null);
	const getNote = (id: number) => entries[`${data.round}:${id}`]?.note ?? emptyNote(id);
	function summary(id: number) {
		const note = getNote(id);
		if (note.claimedAttacked) return $t.notes.attackedSummary;
		const labels = data.artifacts
			.filter((a) => note.artifactClaims[a.id])
			.map((a) => $t.notes.claimSummary(a.animal, $t.discussion.claims[note.artifactClaims[a.id]]));
		if (!labels.length && note.memo) labels.push($t.notes.hasMemo);
		return labels.join($t.notes.summarySeparator) || $t.notes.empty;
	}
	function choose(value: ArtifactClaim | 'attacked' | null) {
		if (!choosing) return;
		onedit(
			choosing.player.playerId,
			value === 'attacked'
				? {
						field: 'claimedAttacked',
						value: true
					}
				: {
						field: 'artifact',
						artifactId: choosing.artifact.id,
						value
					}
		);
		choosing = null;
	}
</script>

<div class="note-list">
	{#each players as player (player.playerId)}
		{@const note = getNote(player.playerId)}
		{@const entry = entries[`${data.round}:${player.playerId}`]}
		<section class="player-note">
			<button
				type="button"
				class="player-heading"
				aria-expanded={expanded === player.playerId}
				onclick={() => (expanded = expanded === player.playerId ? null : player.playerId)}
			>
				<span class="speaking"
					>{$t.discussion.speakingPosition(player.speakingPosition ?? '—')}</span
				>
				<span class="dot" style:background={player.colorCode ?? '#aaa'}></span>
				<span class="player-copy"
					><strong
						>{player.nickname}{player.playerId === data.ownerPlayerId
							? $t.notes.selfSuffix
							: ''}</strong
					>
					<span class="position"
						>{player.actionPosition
							? $t.discussion.actionPosition(player.actionPosition)
							: $t.discussion.notActed}</span
					>
					<small>{summary(player.playerId)}</small></span
				>
				<span
					class="alignment-badge"
					class:good={note.alignment === 'good'}
					class:bad={note.alignment === 'bad'}
				>
					{$t.notes.alignments[note.alignment ?? 'unknown']}
				</span>
				<span aria-hidden="true">{expanded === player.playerId ? '⌃' : '⌄'}</span>
			</button>
			{#if expanded === player.playerId}
				<div class="editor">
					<fieldset class="alignment-editor" aria-label={$t.notes.alignmentLabel(player.nickname)}>
						<legend>{$t.notes.myAlignment}</legend>
						<div class="alignment-options">
							{#each alignmentOptions as value (value)}
								<button
									type="button"
									class:chosen={(note.alignment ?? 'unknown') === value}
									class:good={value === 'good'}
									class:bad={value === 'bad'}
									aria-pressed={(note.alignment ?? 'unknown') === value}
									disabled={!data.editable}
									onclick={() => onedit(player.playerId, { field: 'alignment', value })}
									>{$t.notes.alignments[value]}</button
								>
							{/each}
						</div>
						<p>{$t.notes.alignmentHint}</p>
					</fieldset>
					{#each data.artifacts as artifact (artifact.id)}
						{@const claim = note.claimedAttacked ? undefined : note.artifactClaims[artifact.id]}
						<div class="artifact-row">
							<img src={zodiacImage(artifact.animal)} alt="" /><span
								>{$t.common.artifactName(artifact.animal)}</span
							>
							<button
								type="button"
								class:genuine={claim === 'genuine'}
								class:fake={claim === 'fake'}
								disabled={!data.editable}
								aria-label={$t.notes.recordClaim(
									player.nickname,
									$t.common.artifactName(artifact.animal)
								)}
								onclick={() => (choosing = { player, artifact })}
								>{note.claimedAttacked
									? $t.notes.attacked
									: claim
										? $t.discussion.claims[claim]
										: $t.discussion.notRecorded}<span aria-hidden="true">⌄</span></button
							>
						</div>
					{/each}
					<label class="memo"
						>{$t.notes.memo}
						<textarea
							rows="2"
							maxlength="500"
							value={note.memo}
							disabled={!data.editable}
							oninput={(event) => {
								if (!(event instanceof InputEvent && event.isComposing))
									onedit(
										player.playerId,
										{ field: 'memo', value: event.currentTarget.value },
										true
									);
							}}
							oncompositionend={(event) =>
								onedit(player.playerId, { field: 'memo', value: event.currentTarget.value }, true)}
						></textarea>
					</label>
				</div>
			{/if}
			{#if entry?.status === 'error'}
				<div class="save-message" role="status">
					<span>{entry.message ? resolveText(entry.message, $t) : $t.discussion.notSynced}</span
					><button type="button" disabled={!data.editable} onclick={() => onretry(player.playerId)}
						>{$t.discussion.retry}</button
					>
				</div>
			{:else if entry?.status === 'conflict'}
				<div class="save-message" role="status">
					<p>{$t.notes.conflictMessage}</p>
					<button type="button" onclick={() => onresolve(player.playerId, 'cloud')}
						>{$t.notes.useCloud}</button
					>
					<button
						type="button"
						disabled={!data.editable}
						onclick={() => onresolve(player.playerId, 'mine')}>{$t.notes.keepMine}</button
					>
				</div>
			{/if}
		</section>
	{/each}
</div>
<DiscussionDialog
	open={choosing !== null}
	onclose={() => (choosing = null)}
	title={choosing
		? $t.notes.claimTitle(
				choosing.player.nickname,
				$t.common.artifactName(choosing.artifact.animal)
			)
		: $t.notes.claimTitleFallback}
>
	<div class="choices">
		{#each claimOptions as value (value)}<button type="button" onclick={() => choose(value)}
				>{$t.discussion.claims[value]}</button
			>{/each}
		<button type="button" onclick={() => choose('attacked')}>{$t.notes.attackedOption}</button>
		<button type="button" onclick={() => choose(null)}>{$t.notes.clear}</button>
	</div>
	<p class="choice-hint">
		{$t.notes.claimHint}
	</p>
</DiscussionDialog>

<style>
	.note-list {
		display: grid;
		gap: 8px;
	}
	.player-note {
		border: 1px solid #79633c99;
		border-radius: 12px;
		background: #24221ebf;
		overflow: hidden;
	}
	button {
		min-height: 44px;
		color: inherit;
		cursor: pointer;
	}
	button:disabled {
		cursor: default;
		opacity: 0.65;
	}
	.player-heading {
		display: flex;
		width: 100%;
		text-align: left;
		align-items: center;
		gap: 10px;
		padding: 12px;
		background: transparent;
		border: 0;
	}
	.speaking {
		font-size: 0.75rem;
		white-space: nowrap;
		color: #d8c39e;
	}
	.dot {
		width: 12px;
		height: 12px;
		border-radius: 50%;
		border: 1px solid #ffffff50;
		flex: none;
	}
	.player-copy {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px 10px;
	}
	strong {
		overflow-wrap: anywhere;
	}
	.position {
		font-size: 0.75rem;
		padding: 2px 6px;
		border: 1px solid #79633c;
		color: #dec18a;
		border-radius: 5px;
	}
	small {
		width: 100%;
		color: #c8c1b4;
		overflow-wrap: anywhere;
		font-size: 0.875rem;
	}
	.editor {
		padding: 12px;
		border-top: 1px solid #79633c55;
	}
	.alignment-badge {
		flex: none;
		border: 1px solid #8b8578;
		border-radius: 6px;
		padding: 4px 6px;
		font-size: 0.8rem;
		color: #c8c1b4;
		white-space: nowrap;
	}
	.alignment-badge.good {
		color: #99cdaa;
		border-color: #5e8c6d;
	}
	.alignment-badge.bad {
		color: #ee9c8b;
		border-color: #b96352;
	}
	.alignment-editor {
		grid-column: 1 / -1;
		min-width: 0;
		margin: 0 0 12px;
		padding: 0;
		border: 0;
	}
	.alignment-editor legend {
		padding: 0;
		margin-bottom: 8px;
		font-weight: 600;
	}
	.alignment-options {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
	}
	.alignment-options button {
		min-width: 0;
		padding: 8px 4px;
		font-size: 0.875rem;
		background: #ffffff06;
		border: 1px solid #79633c;
	}
	.alignment-options button + button {
		border-left: 0;
	}
	.alignment-options button:first-child {
		border-radius: 8px 0 0 8px;
	}
	.alignment-options button:last-child {
		border-radius: 0 8px 8px 0;
	}
	.alignment-options .chosen {
		background: #c6a664;
		color: #1c1b19;
		font-weight: 700;
		box-shadow: inset 0 -3px 0 currentColor;
	}
	.alignment-options .chosen.good {
		background: #345440;
		color: #e0f1e3;
	}
	.alignment-options .chosen.bad {
		background: #803c35;
		color: #fff0eb;
	}
	.alignment-options button:focus-visible {
		outline: 2px solid #dec18a;
		outline-offset: 3px;
		z-index: 1;
	}
	.alignment-editor p {
		margin: 8px 0 0;
		color: #c8c1b4;
		font-size: 0.8rem;
		line-height: 1.5;
	}
	.artifact-row {
		display: grid;
		grid-template-columns: 44px 1fr minmax(115px, 48%);
		gap: 8px;
		align-items: center;
		margin-bottom: 8px;
	}
	.artifact-row img {
		width: 44px;
		height: 44px;
		object-fit: cover;
		border-radius: 6px;
	}
	.artifact-row button {
		display: flex;
		justify-content: space-between;
		align-items: center;
		background: #ffffff06;
		border: 1px solid #79633c;
		border-radius: 8px;
		padding: 8px 12px;
	}
	.genuine {
		color: #99cdaa;
	}
	.fake {
		color: #ee9c8b;
	}
	.choice-hint {
		color: #c8c1b4;
		font-size: 0.875rem;
		line-height: 1.6;
	}
	.memo {
		margin-top: 12px;
		display: grid;
		gap: 8px;
		color: #c8c1b4;
		font-size: 0.875rem;
	}
	textarea {
		resize: vertical;
		width: 100%;
		font-size: 1rem;
		line-height: 1.6;
		padding: 10px;
		color: #f5f1e8;
		background: #ffffff06;
		border: 1px solid #79633c;
		border-radius: 8px;
	}
	.choices {
		display: grid;
		gap: 10px;
	}
	.choices button,
	.save-message button {
		padding: 10px;
		border: 1px solid #79633c;
		border-radius: 8px;
		background: #ffffff08;
		color: #f5f1e8;
	}
	.save-message {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
		padding: 12px;
		color: #e5cb9c;
		font-size: 0.875rem;
	}
	.save-message p {
		width: 100%;
	}
	@media (min-width: 1024px) {
		.editor {
			display: grid;
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: 8px 20px;
		}
		.artifact-row {
			margin-bottom: 0;
		}
		.memo {
			grid-column: 1 / -1;
		}
	}
</style>
