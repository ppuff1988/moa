<script lang="ts">
	import Modal from '$lib/components/ui/Modal.svelte';
	import { useI18n } from '$lib/i18n';
	import { resolveText, type DisplayText } from '$lib/i18n/display-text';
	import type { BlockedPlayer } from '$lib/types/public-room';
	import { createLatestRequestTracker } from '$lib/utils/latestRequest';

	const t = useI18n();
	/** 公開房房主查看與解除本房封鎖；每次開啟都重新讀取 */
	let { isOpen, roomName, onclose }: { isOpen: boolean; roomName: string; onclose: () => void } =
		$props();

	let players = $state<BlockedPlayer[] | null>(null);
	let error = $state<DisplayText | null>(null);
	let unblockedName = $state<string | null>(null);
	let pendingUserId = $state<number | null>(null);
	const requests = createLatestRequestTracker();

	$effect(() => {
		if (!isOpen) return;
		players = null;
		unblockedName = null;
		void load();
		return () => requests.invalidate();
	});

	/** 失敗時設定要顯示的原因並回傳 null */
	async function send(path: string, method: string, failed: DisplayText) {
		const request = requests.start();
		error = null;
		try {
			const response = await fetch(`/api/room/${encodeURIComponent(roomName)}/blocks${path}`, {
				method,
				credentials: 'include'
			});
			const data = await response.json();
			if (!requests.isLatest(request)) return null;
			if (response.ok) return data;
			error = data.message || failed;
		} catch {
			if (requests.isLatest(request)) error = failed;
		}
		return null;
	}

	async function load() {
		const data = await send('', 'GET', (m) => m.blockList.loadFailed);
		if (data) players = data.players;
	}

	async function unblock(player: BlockedPlayer) {
		pendingUserId = player.userId;
		const done = await send(`/${player.userId}`, 'DELETE', (m) => m.blockList.unblockFailed);
		pendingUserId = null;
		if (!done) return;
		players = (players ?? []).filter((item) => item.userId !== player.userId);
		unblockedName = player.nickname;
	}
</script>

<Modal {isOpen} title={$t.blockList.heading} onClose={onclose}>
	<div class="block-list">
		{#if unblockedName !== null}
			<p class="text" role="status">{$t.blockList.unblocked(unblockedName)}</p>
		{/if}
		{#if error}<p class="text error" role="alert">{resolveText(error, $t)}</p>{/if}

		{#if players === null}
			{#if !error}<p class="text hint">{$t.common.loading}</p>{/if}
		{:else if players.length === 0}
			<p class="text hint">{$t.blockList.empty}</p>
			{#if unblockedName !== null}
				<p class="text hint">{$t.blockList.canRejoin}</p>
			{/if}
		{:else}
			<ul>
				{#each players as player (player.userId)}
					<li>
						<span>{player.nickname}</span>
						<button
							type="button"
							class="btn-quiet"
							aria-label={$t.blockList.unblockPlayer(player.nickname)}
							disabled={pendingUserId !== null}
							onclick={() => unblock(player)}>{$t.blockList.unblock}</button
						>
					</li>
				{/each}
			</ul>
			<p class="text hint">{$t.blockList.scope}</p>
		{/if}
	</div>
</Modal>

<style>
	.block-list {
		display: grid;
		gap: 0.75rem;
	}
	.block-list .text {
		margin: 0;
		font-size: 1rem;
		overflow-wrap: anywhere;
	}
	.block-list .hint {
		color: #c8c1b4;
		font-size: 0.875rem;
		line-height: 1.5;
	}
	.block-list .error {
		color: var(--claim-fake);
	}
	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		padding: 0.625rem 0;
		border-top: 1px solid #79633c80;
	}
	li span {
		min-width: 0;
		color: #f5f1e8;
		font-weight: 700;
		overflow-wrap: anywhere;
	}
	li button {
		flex: none;
		padding-inline: 1rem;
	}
</style>
