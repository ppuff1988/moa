<script lang="ts">
	import Modal from '$lib/components/ui/Modal.svelte';
	import { useI18n } from '$lib/i18n';
	import { resolveText, type DisplayText } from '$lib/i18n/display-text';
	import { parseDiscordInvite } from '$lib/utils/discord-invite';
	import DiscordLinkField from './DiscordLinkField.svelte';

	const t = useI18n();
	/** 房主加上、更換或清除房間的 Discord 連結 */
	let {
		isOpen,
		inviteUrl,
		isPublic,
		onsave,
		onclose
	}: {
		isOpen: boolean;
		inviteUrl: string | null;
		isPublic: boolean;
		/** 儲存失敗時回傳要顯示的原因 */
		onsave: (inviteUrl: string | null) => Promise<DisplayText | null>;
		onclose: () => void;
	} = $props();

	let value = $state('');
	let saving = $state(false);
	let error = $state<DisplayText | null>(null);

	// 只在開啟時帶入目前的連結，編輯途中的即時更新不會蓋掉輸入
	let wasOpen = false;
	$effect.pre(() => {
		if (isOpen && !wasOpen) {
			value = inviteUrl ?? '';
			error = null;
		}
		wasOpen = isOpen;
	});

	const canSave = $derived(value.trim() ? parseDiscordInvite(value) !== null : !isPublic);

	async function save(event: SubmitEvent) {
		event.preventDefault();
		if (!canSave || saving) return;
		saving = true;
		error = await onsave(value.trim() || null);
		saving = false;
		if (!error) onclose();
	}
</script>

<Modal
	{isOpen}
	title={inviteUrl ? $t.discord.changeTitle : $t.discord.add}
	onClose={() => !saving && onclose()}
>
	<form class="link-form panel-form" onsubmit={save}>
		<DiscordLinkField
			id="discordInviteUrl"
			{value}
			hint={isPublic ? $t.discord.publicHint : $t.discord.privateHint}
			required={isPublic}
			disabled={saving}
			onchange={(next) => (value = next)}
		/>
		{#if inviteUrl}<p class="revoke">{$t.discord.revokeHint}</p>{/if}
		{#if error}<p class="error" role="alert">{resolveText(error, $t)}</p>{/if}
		<div class="actions">
			<button type="button" class="btn-quiet" onclick={onclose} disabled={saving}>
				{$t.common.cancel}
			</button>
			<button type="submit" class="btn-gold" disabled={!canSave || saving}>
				{saving ? $t.discord.saving : $t.discord.save}
			</button>
		</div>
	</form>
</Modal>

<style>
	.link-form {
		display: grid;
		gap: 0.75rem;
	}
	.link-form .revoke,
	.link-form .error {
		margin: 0;
		color: #c8c1b4;
		font-size: 0.875rem;
		line-height: 1.5;
	}
	.link-form .error {
		color: var(--claim-fake);
	}
	.actions {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.75rem;
		margin-top: 0.5rem;
	}
	.actions button {
		padding-inline: 0.75rem;
	}
</style>
