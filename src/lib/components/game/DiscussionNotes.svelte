<script lang="ts">
	import { useI18n } from '$lib/i18n';
	import { resolveText } from '$lib/i18n/display-text';
	import AlignmentPicker from './AlignmentPicker.svelte';
	import ClaimPicker from './ClaimPicker.svelte';
	import PlayerNoteSummary from './PlayerNoteSummary.svelte';
	import RolePicker from './RolePicker.svelte';
	import { emptyNote } from '$lib/utils/discussion';
	import type { DiscussionData, DiscussionPlayer, NoteChange } from '$lib/types/discussion';
	import type { NoteEntry } from '$lib/stores/discussionNotes';
	const t = useI18n();
	let {
		data,
		players,
		entries,
		expanded = $bindable(null),
		orderBy,
		judging = false,
		onedit,
		onretry,
		onresolve
	}: {
		data: DiscussionData;
		players: DiscussionPlayer[];
		entries: Record<string, NoteEntry>;
		expanded: number | null;
		orderBy: 'speaking' | 'action';
		/** 只判斷好壞人與角色：看得到說法，但不能修改 */
		judging?: boolean;
		onedit: (id: number, change: NoteChange, debounce?: boolean) => void;
		onretry: (id: number) => void;
		onresolve: (id: number, choice: 'cloud' | 'mine') => void;
	} = $props();
	const getNote = (id: number) => entries[`${data.round}:${id}`]?.note ?? emptyNote(id);
</script>

<div class="note-list">
	{#each players as player (player.playerId)}
		{@const note = getNote(player.playerId)}
		{@const entry = entries[`${data.round}:${player.playerId}`]}
		<section class="player-note">
			<div class="player-row">
				<button
					type="button"
					class="player-heading"
					aria-expanded={expanded === player.playerId}
					onclick={() => (expanded = expanded === player.playerId ? null : player.playerId)}
				>
					<PlayerNoteSummary
						{player}
						{note}
						artifacts={data.artifacts}
						{orderBy}
						isSelf={player.playerId === data.ownerPlayerId}
						expanded={expanded === player.playerId}
					/>
				</button>
				<AlignmentPicker
					nickname={player.nickname}
					value={note.alignment}
					roleGuess={note.roleGuess}
					disabled={!data.editable}
					onchange={(value) => onedit(player.playerId, { field: 'alignment', value })}
				/>
			</div>
			{#if judging && note.memo}<p class="said-memo">{note.memo}</p>{/if}
			{#if expanded === player.playerId}
				<div class="editor">
					{#if !judging}
						<ClaimPicker
							nickname={player.nickname}
							{note}
							artifacts={data.artifacts}
							disabled={!data.editable}
							onchange={(change) => onedit(player.playerId, change)}
						/>
					{/if}
					{#if data.ownerCamp}
						<RolePicker
							nickname={player.nickname}
							value={note.roleGuess}
							ownerCamp={data.ownerCamp}
							disabled={!data.editable}
							onchange={(value) => onedit(player.playerId, { field: 'roleGuess', value })}
						/>
					{/if}
					{#if !judging}
						<label class="memo"
							>{$t.notes.memo}
							<textarea
								rows="1"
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
									onedit(
										player.playerId,
										{ field: 'memo', value: event.currentTarget.value },
										true
									)}
							></textarea>
						</label>
					{/if}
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
	/* 手機較窄時，好壞人選擇移到下一行 */
	.player-row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
		padding: 8px 10px;
	}
	.player-heading {
		flex: 1 1 10rem;
		min-width: 0;
		padding: 0;
		border: 0;
		background: transparent;
	}
	.said-memo {
		margin: 0;
		padding: 0 10px 8px;
		color: #c8c1b4;
		font-size: 0.875rem;
		line-height: 1.5;
		overflow-wrap: anywhere;
		white-space: pre-line;
	}
	.editor {
		display: grid;
		gap: 10px;
		padding: 12px;
		border-top: 1px solid #79633c55;
	}
	.memo {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		align-items: center;
		gap: 8px;
		color: #c8c1b4;
		font-size: 0.875rem;
	}
	textarea {
		/* 平時一行，內容變長時自動加高 */
		field-sizing: content;
		min-height: 44px;
		max-height: 12rem;
		resize: none;
		width: 100%;
		font-size: 1rem;
		line-height: 1.6;
		padding: 10px;
		color: #f5f1e8;
		background: #ffffff06;
		border: 1px solid #79633c;
		border-radius: 8px;
	}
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
</style>
