<script lang="ts">
	import { useI18n } from '$lib/i18n';
	import { addNotification } from '$lib/stores/notifications';

	const t = useI18n();
	/** 加入與複製房主的 Discord 語音連結 */
	let { inviteUrl }: { inviteUrl: string } = $props();

	/** 瀏覽器不允許複製時，改為顯示文字讓玩家自己選取 */
	let copyFailed = $state(false);

	async function copy() {
		try {
			await navigator.clipboard.writeText(inviteUrl);
			copyFailed = false;
			addNotification((m) => m.discord.copied, 'success');
		} catch {
			copyFailed = true;
		}
	}
</script>

<div class="voice">
	<p class="note">{$t.discord.ownership}</p>
	<div class="actions">
		<a class="btn-discord" href={inviteUrl} target="_blank" rel="noopener noreferrer"
			>{$t.discord.join} <span aria-hidden="true">↗</span></a
		>
		<button type="button" class="btn-quiet" onclick={copy}>{$t.discord.copy}</button>
	</div>
	{#if copyFailed}
		<p class="note" role="status">{$t.discord.copyFailed} <span class="link">{inviteUrl}</span></p>
	{/if}
</div>

<style>
	.voice .note {
		margin: 0;
		color: #d8d1c4;
		font-size: 0.9375rem;
		line-height: 1.5;
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin: 0.75rem 0;
	}
	.actions > * {
		flex: 1 1 auto;
		gap: 0.375rem;
		padding-inline: 0.75rem;
		text-decoration: none;
	}
	.actions a {
		flex-grow: 2;
	}
	.link {
		user-select: all;
		overflow-wrap: anywhere;
	}
</style>
