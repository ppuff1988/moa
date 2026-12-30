<script lang="ts">
	import DiscordLinkModal from '$lib/components/room/DiscordLinkModal.svelte';
	import DiscordVoiceActions from '$lib/components/room/DiscordVoiceActions.svelte';
	import Modal from '$lib/components/ui/Modal.svelte';
	import { useI18n } from '$lib/i18n';
	import type { DisplayText } from '$lib/i18n/display-text';

	const t = useI18n();
	/** 遊戲中的語音視窗；私人房沒有連結時，房主直接進入新增連結 */
	let {
		open = $bindable(false),
		inviteUrl,
		canEdit,
		isPublic,
		onsave
	}: {
		open?: boolean;
		inviteUrl: string | null;
		canEdit: boolean;
		isPublic: boolean;
		onsave: (inviteUrl: string | null) => Promise<DisplayText | null>;
	} = $props();

	let changing = $state(false);
	const editing = $derived(open && canEdit && (changing || !inviteUrl));

	function close() {
		open = false;
		changing = false;
	}
</script>

<Modal isOpen={open && !editing && inviteUrl !== null} title={$t.discord.heading} onClose={close}>
	{#if inviteUrl}
		<div class="game-voice">
			<div class="discord-panel"><DiscordVoiceActions {inviteUrl} /></div>
			{#if canEdit}
				<button type="button" class="btn-text" onclick={() => (changing = true)}>
					{$t.discord.change}
				</button>
			{:else}
				<p class="ask-host">{$t.discord.askHost}</p>
			{/if}
		</div>
	{/if}
</Modal>

<DiscordLinkModal isOpen={editing} {inviteUrl} {isPublic} {onsave} onclose={close} />

<style>
	.game-voice {
		display: grid;
	}
	.game-voice .ask-host {
		margin: 0.75rem 0 0;
		color: #c8c1b4;
		font-size: 0.875rem;
	}
</style>
