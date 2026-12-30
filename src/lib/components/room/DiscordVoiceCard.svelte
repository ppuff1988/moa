<script lang="ts">
	import DiscordIcon from '$lib/components/ui/DiscordIcon.svelte';
	import { useI18n } from '$lib/i18n';
	import type { DisplayText } from '$lib/i18n/display-text';
	import DiscordLinkModal from './DiscordLinkModal.svelte';
	import DiscordVoiceActions from './DiscordVoiceActions.svelte';

	const t = useI18n();
	/** 大廳的語音連結；沒有連結時只有房主看得到新增按鈕 */
	let {
		inviteUrl,
		canEdit,
		isPublic,
		onsave
	}: {
		inviteUrl: string | null;
		canEdit: boolean;
		isPublic: boolean;
		onsave: (inviteUrl: string | null) => Promise<DisplayText | null>;
	} = $props();

	let editing = $state(false);
</script>

{#if inviteUrl}
	<section class="voice-card discord-panel" aria-labelledby="voice-heading">
		<header>
			<h2 id="voice-heading"><DiscordIcon />{$t.discord.heading}</h2>
			{#if canEdit}
				<button type="button" class="btn-text" onclick={() => (editing = true)}>
					{$t.discord.change}
				</button>
			{/if}
		</header>
		<DiscordVoiceActions {inviteUrl} />
	</section>
{:else if canEdit}
	<button type="button" class="btn-quiet add" onclick={() => (editing = true)}>
		{$t.discord.add}
	</button>
{/if}

<DiscordLinkModal
	isOpen={editing && canEdit}
	{inviteUrl}
	{isPublic}
	{onsave}
	onclose={() => (editing = false)}
/>

<style>
	.voice-card {
		margin-bottom: 1rem;
		padding-top: 0.5rem;
	}
	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		min-height: 44px;
	}
	h2 {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		margin: 0;
		color: var(--discord);
		font-size: 1.125rem;
		font-weight: 600;
	}
	.add {
		width: 100%;
		margin-bottom: 1rem;
	}
</style>
