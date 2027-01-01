<script lang="ts">
	import { tick } from 'svelte';
	import { useI18n } from '$lib/i18n';
	import { resolveText } from '$lib/i18n/display-text';
	import ClaimPicker from './ClaimPicker.svelte';
	import AlignmentPicker from './AlignmentPicker.svelte';
	import PlayerJudgment from './PlayerJudgment.svelte';
	import PlayerNoteSummary from './PlayerNoteSummary.svelte';
	import { emptyNote } from '$lib/utils/discussion';
	import RolePicker from './RolePicker.svelte';
	import type {
		DiscussionData,
		DiscussionPlayer,
		NoteChange,
		PlayerAlignment,
		RoleGuess
	} from '$lib/types/discussion';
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
	/** 要找的對方陣營；判斷某人屬於這個陣營後，可以接著猜角色 */
	const rivalCamp = $derived<'good' | 'bad' | undefined>(
		data.ownerCamp ? (data.ownerCamp === 'good' ? 'bad' : 'good') : undefined
	);
	/** 正在寫備註的玩家；平時只留一個按鈕，展開的內容才不會太長 */
	let memoFor = $state<number | null>(null);
	let list: HTMLElement;
	/** 展開後把整位玩家捲進畫面，不被底部固定的按鈕遮住；太高時對齊上緣，從頭看起 */
	async function open(id: number) {
		expanded = id;
		await tick();
		const section = list?.querySelector<HTMLElement>(`[data-player-id="${id}"]`);
		if (!section) return;
		const { scrollMarginTop, scrollMarginBottom } = getComputedStyle(section);
		const room = innerHeight - parseFloat(scrollMarginTop) - parseFloat(scrollMarginBottom);
		section.scrollIntoView({
			block: section.offsetHeight > room ? 'start' : 'nearest',
			behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
		});
	}
	function toggle(id: number) {
		if (expanded === id) expanded = null;
		else void open(id);
	}
	function judge(id: number, value: PlayerAlignment) {
		onedit(id, { field: 'alignment', value });
		if (value === rivalCamp) void open(id);
		else if (expanded === id) expanded = null;
	}
	function guess(id: number, value: RoleGuess | null) {
		onedit(id, { field: 'roleGuess', value });
		if (value) expanded = null;
	}
	/** 收起這位並打開下一位；按鈕會跟著消失，鍵盤焦點移到對應的玩家列 */
	async function advance(from: number, next?: number) {
		if (next === undefined) expanded = null;
		else await open(next);
		await tick();
		list
			?.querySelector<HTMLElement>(`[data-player-id="${next ?? from}"] .player-heading`)
			?.focus({ preventScroll: true });
	}
	async function openMemo(id: number) {
		memoFor = id;
		await tick();
		list?.querySelector<HTMLElement>(`[data-player-id="${id}"] textarea`)?.focus();
	}
	const getNote = (id: number) => entries[`${data.round}:${id}`]?.note ?? emptyNote(id);
</script>

<div class="note-list" bind:this={list}>
	{#each players as player, index (player.playerId)}
		{@const next = players[index + 1]}
		{@const note = getNote(player.playerId)}
		{@const entry = entries[`${data.round}:${player.playerId}`]}
		<section class="player-note" data-player-id={player.playerId}>
			{#if judging}
				{@const guessing = rivalCamp && {
					camp: rivalCamp,
					open: expanded === player.playerId && note.alignment === rivalCamp
				}}
				<div class="judging">
					<div class="player">
						<PlayerNoteSummary
							{player}
							{note}
							artifacts={data.artifacts}
							{orderBy}
							isSelf={player.playerId === data.ownerPlayerId}
							judging
						/>
					</div>
					<div class="alignment">
						<AlignmentPicker
							nickname={player.nickname}
							value={note.alignment}
							roleGuess={note.roleGuess}
							{guessing}
							disabled={!data.editable}
							onchange={(value) => judge(player.playerId, value)}
							ontoggle={() => toggle(player.playerId)}
						/>
					</div>
					{#if data.ownerCamp && guessing?.open}
						<div class="guess-role">
							<span>{$t.notes.guessRole}</span>
							<RolePicker
								nickname={player.nickname}
								value={note.roleGuess}
								ownerCamp={data.ownerCamp}
								disabled={!data.editable}
								onchange={(value) => guess(player.playerId, value)}
							/>
						</div>
					{/if}
					{#if note.memo}<p class="said-memo">{note.memo}</p>{/if}
				</div>
			{:else}
				<button
					type="button"
					class="player-heading"
					aria-expanded={expanded === player.playerId}
					onclick={() => toggle(player.playerId)}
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
				{#if expanded === player.playerId}
					<div class="editor">
						<ClaimPicker
							nickname={player.nickname}
							{note}
							artifacts={data.artifacts}
							disabled={!data.editable}
							onchange={(change) => onedit(player.playerId, change)}
						/>
						<!-- 聽發言時只記說法，好壞人到「依行動」再判斷；沒有座位的舊局沒有那個畫面 -->
						{#if orderBy === 'action'}
							<PlayerJudgment
								nickname={player.nickname}
								{note}
								ownerCamp={data.ownerCamp}
								disabled={!data.editable}
								onchange={(change) => onedit(player.playerId, change)}
							/>
						{/if}
						{#if note.memo || memoFor === player.playerId}<label class="memo"
								>{$t.notes.memo}
								<textarea
									rows="1"
									maxlength="500"
									value={note.memo}
									disabled={!data.editable}
									onfocus={() => (memoFor = player.playerId)}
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
							</label>{/if}
						{#if data.editable}
							<div class="actions">
								{#if !note.memo && memoFor !== player.playerId}
									<button type="button" class="quiet" onclick={() => openMemo(player.playerId)}
										>{$t.notes.addMemo}</button
									>
								{/if}
								<!-- 照發言順序往下記，不必自己收起再點開 -->
								{#if orderBy === 'speaking'}
									<button
										type="button"
										class="next"
										onclick={() => advance(player.playerId, next?.playerId)}
										>{next ? $t.notes.nextPlayer(next.nickname) : $t.notes.done}</button
									>
								{/if}
							</div>
						{/if}
					</div>
				{/if}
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
		/* 下方留給手機底部固定的「開始投票」 */
		scroll-margin-block: 0.5rem 6.5rem;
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
	/* 整列都可以點，不必對準名字 */
	.player-heading {
		display: block;
		width: 100%;
		min-height: 56px;
		padding: 10px 12px;
		border: 0;
		background: transparent;
		text-align: left;
		touch-action: manipulation;
	}
	.player-heading:active,
	.player-heading[aria-expanded='true'] {
		background: #ffffff0a;
	}
	.player-heading:focus-visible {
		outline: 2px solid #dec18a;
		outline-offset: -3px;
		border-radius: 12px;
	}
	/* 名字與選項同一行，真的放不下時選項才移到下一行 */
	.judging {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
		padding: 10px;
	}
	.player {
		flex: 1 1 8rem;
	}
	.alignment {
		margin-left: auto;
	}
	.guess-role {
		display: flex;
		flex: 1 0 100%;
		align-items: center;
		justify-content: flex-end;
		gap: 12px;
		color: #c8c1b4;
		font-size: 0.875rem;
	}
	.guess-role > :global(.options) {
		flex: 0 1 11rem;
	}
	.said-memo {
		flex-basis: 100%;
		margin: 0;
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
		scroll-margin-bottom: 6.5rem;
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
	.actions {
		display: flex;
		gap: 8px;
	}
	.actions button {
		padding: 8px 14px;
		border: 1px solid #79633c;
		border-radius: 8px;
		background: #ffffff06;
		font-size: 0.875rem;
	}
	.actions .quiet {
		flex: none;
	}
	.actions .next {
		flex: 1;
		min-width: 0;
		border-color: transparent;
		background: #dec18a;
		color: #1a1a1a;
		font-size: 1rem;
		font-weight: 700;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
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
