<script lang="ts">
	import { useI18n } from '$lib/i18n';
	import type { Messages } from '$lib/i18n/messages/zh-TW';
	import { fetchRematchState, joinRematch } from '$lib/services/rematchService';
	import { addNotification } from '$lib/stores/notifications';
	import type { RematchState } from '$lib/types/rematch';
	import { onMount } from 'svelte';

	const POLL_MS = 3000;

	const t = useI18n();
	/** 完賽後開新局或加入新局；其他人還在看結果，所以由每個人自己決定何時加入 */
	let {
		roomName,
		isPublic = false,
		onjoined,
		onarchived
	}: {
		roomName: string;
		isPublic?: boolean;
		/** 已加入新的一局，回報要前往的房號 */
		onjoined: (roomName: string) => void | Promise<void>;
		/** 原房號已交給新的一局，這一局改用新的名稱 */
		onarchived: (roomName: string) => void;
	} = $props();
	let rematch = $state<RematchState | null>(null);
	let busy = $state(false);

	async function refresh() {
		const requested = roomName;
		const next = await fetchRematchState(requested);
		if (!next || busy || requested !== roomName) return;
		rematch = next;
		if (next.roomName !== roomName) onarchived(next.roomName);
	}

	onMount(() => {
		void refresh();
		const timer = setInterval(refresh, POLL_MS);
		return () => clearInterval(timer);
	});

	async function enter() {
		if (busy) return;
		busy = true;
		const result = await joinRematch(roomName);
		if (result.ok) {
			await onjoined(result.roomName);
			return;
		}
		busy = false;
		addNotification(result.message || ((m: Messages) => m.rematch.failed), 'error');
		void refresh();
	}
</script>

{#if rematch}
	<div class="rematch">
		{#if rematch.status === 'open'}
			<button type="button" class="btn-gold" disabled={busy} onclick={enter}
				>{$t.rematch.join}</button
			>
			<p role="status">{$t.rematch.openHint}</p>
		{:else if rematch.status === 'closed'}
			<p role="status">{$t.rematch.closed}</p>
		{:else if rematch.canCreate}
			<button type="button" class="btn-gold" disabled={busy} onclick={enter}
				>{$t.rematch.create}</button
			>
			<p>{$t.rematch.createHint(isPublic)}</p>
		{:else}
			<p role="status">{$t.rematch.waiting}</p>
		{/if}
	</div>
{/if}

<style>
	/* 結算內容很長，按鈕固定在畫面底部 */
	.rematch {
		position: sticky;
		z-index: 5;
		bottom: max(0.5rem, env(safe-area-inset-bottom));
		display: grid;
		gap: 6px;
		margin-top: 18px;
		padding: 10px 12px;
		border: 1px solid var(--panel-border);
		border-radius: 16px;
		background: var(--panel-bg);
		box-shadow: 0 8px 32px #000000a0;
		text-align: center;
	}
	button {
		width: 100%;
	}
	p {
		margin: 0;
		color: #c8c1b4;
		font-size: 0.875rem;
		line-height: 1.5;
	}
</style>
