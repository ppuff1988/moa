<script lang="ts">
	import { useI18n } from '$lib/i18n';
	import type { DiscussionNote, PlayerAlignment } from '$lib/types/discussion';
	import { alignmentOptions } from '$lib/utils/discussion';
	import OptionPicker, { type OptionTone } from './OptionPicker.svelte';

	const t = useI18n();
	const tones: Record<PlayerAlignment, OptionTone> = { good: 'good', unknown: 'quiet', bad: 'bad' };
	/** 好壞人三選一；只回報選擇，不處理儲存 */
	let {
		nickname,
		value,
		roleGuess = null,
		disabled = false,
		onchange
	}: {
		nickname: string;
		value: PlayerAlignment;
		/** 有猜角色時，直接顯示在已選的陣營上 */
		roleGuess?: DiscussionNote['roleGuess'];
		disabled?: boolean;
		onchange: (value: PlayerAlignment) => void;
	} = $props();
	const options = $derived(
		alignmentOptions.map((option) => {
			const label = $t.notes.alignments[option];
			const role = option === value && roleGuess ? $t.names.role(roleGuess) : null;
			return {
				value: option,
				label: role ?? label,
				description: role ? $t.notes.alignmentWithRole(label, role) : undefined,
				tone: tones[option]
			};
		})
	);
</script>

<OptionPicker
	label={$t.notes.alignmentLabel(nickname)}
	{options}
	{value}
	{disabled}
	onchange={(next) => next && onchange(next)}
/>
