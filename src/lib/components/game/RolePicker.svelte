<script lang="ts">
	import { useI18n } from '$lib/i18n';
	import type { RoleGuess } from '$lib/types/discussion';
	import { guessedCamp, roleGuessOptions } from '$lib/utils/discussion';
	import OptionPicker from './OptionPicker.svelte';

	const t = useI18n();
	/** 猜一位玩家的角色；只列出本人陣營要找的對方角色，只回報選擇，不處理儲存 */
	let {
		nickname,
		value,
		ownerCamp,
		disabled = false,
		onchange
	}: {
		nickname: string;
		value: RoleGuess | null;
		ownerCamp: 'good' | 'bad';
		disabled?: boolean;
		onchange: (value: RoleGuess | null) => void;
	} = $props();
	const options = $derived(
		roleGuessOptions
			.filter((role) => guessedCamp(role) !== ownerCamp)
			.map((role) => ({
				value: role,
				label: $t.names.role(role),
				tone: ownerCamp === 'good' ? ('bad' as const) : ('good' as const)
			}))
	);
</script>

<div class="role-picker">
	<span>{$t.notes.guessRole}</span>
	<OptionPicker
		label={$t.notes.guessRoleOf(nickname)}
		{options}
		{value}
		{disabled}
		clearable
		{onchange}
	/>
</div>

<style>
	.role-picker {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 13rem);
		align-items: center;
		gap: 8px;
	}
</style>
