<script lang="ts">
	import { useI18n } from '$lib/i18n';
	import { parseDiscordInvite } from '$lib/utils/discord-invite';

	const t = useI18n();
	/** Discord 邀請連結欄位；只檢查格式並顯示提示，不處理儲存 */
	let {
		id,
		value,
		hint,
		label = $t.discord.label,
		required = false,
		disabled = false,
		onchange
	}: {
		id: string;
		value: string;
		hint: string;
		label?: string;
		/** 必填時，離開欄位後才提醒還沒填 */
		required?: boolean;
		disabled?: boolean;
		onchange: (value: string) => void;
	} = $props();

	let visited = $state(false);
	const invalid = $derived(value.trim() ? parseDiscordInvite(value) === null : required && visited);
</script>

<div class="field">
	<label for={id}>{label}</label>
	<input
		{id}
		type="text"
		inputmode="url"
		autocomplete="off"
		autocapitalize="off"
		spellcheck="false"
		placeholder="https://discord.gg/xxxx"
		{value}
		{disabled}
		aria-invalid={invalid}
		aria-describedby="{id}-hint"
		oninput={(event) => onchange(event.currentTarget.value)}
		onblur={() => (visited = true)}
	/>
	<p id="{id}-hint" class="hint" class:invalid aria-live="polite">
		{invalid ? $t.discord.invalid : hint}
	</p>
</div>

<style>
	.field {
		display: grid;
		gap: 0.375rem;
	}
	.field .hint {
		margin: 0;
		color: #c8c1b4;
		font-size: 0.875rem;
		line-height: 1.5;
		text-wrap: pretty;
		overflow-wrap: anywhere;
	}
	.field .invalid {
		color: var(--claim-fake);
	}
</style>
