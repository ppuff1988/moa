<script lang="ts">
	import type { DiscussionNote, NoteChange } from '$lib/types/discussion';
	import AlignmentPicker from './AlignmentPicker.svelte';
	import RolePicker from './RolePicker.svelte';

	/** 對一位玩家的判斷：好壞人與猜角色排成一行；只回報修改，不處理儲存 */
	let {
		nickname,
		note,
		ownerCamp,
		disabled = false,
		onchange
	}: {
		nickname: string;
		note: Pick<DiscussionNote, 'alignment' | 'roleGuess'>;
		/** 還不知道自己的陣營時，不列出可猜的角色 */
		ownerCamp: 'good' | 'bad' | null;
		disabled?: boolean;
		onchange: (change: NoteChange) => void;
	} = $props();
</script>

<div class="judgment">
	<div class="alignment">
		<AlignmentPicker
			{nickname}
			value={note.alignment}
			{disabled}
			onchange={(value) => onchange({ field: 'alignment', value })}
		/>
	</div>
	{#if ownerCamp}
		<div class="role">
			<RolePicker
				{nickname}
				value={note.roleGuess}
				{ownerCamp}
				{disabled}
				onchange={(value) => onchange({ field: 'roleGuess', value })}
			/>
		</div>
	{/if}
</div>

<style>
	/* 放不下時，猜角色整組移到下一行 */
	.judgment {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.alignment {
		flex: 3 1 9rem;
	}
	.role {
		flex: 2 1 7rem;
	}
</style>
