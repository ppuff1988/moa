<script lang="ts">
	import { onMount } from 'svelte';
	import { useI18n } from '$lib/i18n';
	import { resolveText, type DisplayText } from '$lib/i18n/display-text';
	import type { Messages } from '$lib/i18n/messages/zh-TW';
	import type { PublicRoom } from '$lib/types/public-room';
	import { joinRoom } from '$lib/utils/join-room';
	import { createLatestRequestTracker } from '$lib/utils/latestRequest';

	const t = useI18n();
	/** 首頁的公開房列表；頁面在背景時停止更新 */
	let {
		notice: initialNotice = null,
		onunauthorized
	}: {
		/** 一開始就要顯示的說明，例如公開局被提前結束 */
		notice?: DisplayText | null;
		/** 登入失效，已停止更新 */
		onunauthorized: () => void;
	} = $props();

	const POLL_INTERVAL = 5000;
	let rooms = $state<PublicRoom[] | null>(null);
	let loadFailed = $state(false);
	let joiningRoom = $state<string | null>(null);
	/** 點選後顯示完整暱稱的房間；過長的暱稱平常會省略 */
	let expandedRoom = $state<string | null>(null);
	let joinNotice = $state<DisplayText | null>(null);
	const notice = $derived(joinNotice ?? initialNotice);
	const requests = createLatestRequestTracker();
	let timer: ReturnType<typeof setInterval> | undefined;

	function stop() {
		clearInterval(timer);
		timer = undefined;
		requests.invalidate();
	}

	function requireLogin() {
		stop();
		onunauthorized();
	}

	async function refresh() {
		const request = requests.start();
		try {
			const response = await fetch('/api/room/public', { credentials: 'include' });
			if (!requests.isLatest(request)) return;
			if (response.status === 401) return requireLogin();
			if (!response.ok) throw new Error(`HTTP ${response.status}`);
			const data = await response.json();
			if (!requests.isLatest(request)) return;
			rooms = data.rooms;
			loadFailed = false;
		} catch {
			if (requests.isLatest(request)) loadFailed = true;
		}
	}

	function followVisibility() {
		stop();
		if (document.visibilityState !== 'visible') return;
		void refresh();
		timer = setInterval(refresh, POLL_INTERVAL);
	}

	onMount(() => {
		followVisibility();
		document.addEventListener('visibilitychange', followVisibility);
		return () => {
			document.removeEventListener('visibilitychange', followVisibility);
			stop();
		};
	});

	async function join(roomName: string) {
		if (joiningRoom) return;
		joiningRoom = roomName;
		const result = await joinRoom(roomName);
		if (result.ok) return;
		joiningRoom = null;
		if (result.status === 401) return requireLogin();
		const reason = result.message;
		joinNotice = (m: Messages) =>
			m.publicRooms.joinFailed(roomName, resolveText(reason, m).replace(/[。.]$/, ''));
		void refresh();
	}
</script>

<section class="public-rooms" aria-labelledby="public-rooms-title">
	<header>
		<h2 id="public-rooms-title">{$t.publicRooms.heading}</h2>
		<span>{$t.publicRooms.refreshRate}</span>
	</header>
	{#if notice}<p class="notice" role="status">{resolveText(notice, $t)}</p>{/if}

	{#if loadFailed}
		<div class="message">
			<p role="alert">{$t.publicRooms.loadFailed}</p>
			<button type="button" class="btn-quiet" onclick={refresh}>{$t.publicRooms.reload}</button>
		</div>
	{:else if rooms === null}
		<div class="message"><p>{$t.common.loading}</p></div>
	{:else if rooms.length === 0}
		<div class="message"><p>{$t.publicRooms.empty}</p></div>
	{:else}
		<ul>
			{#each rooms as room (room.roomName)}
				<li>
					<button
						type="button"
						class="details"
						aria-expanded={expandedRoom === room.roomName}
						onclick={() => (expandedRoom = expandedRoom === room.roomName ? null : room.roomName)}
					>
						<span class="room">
							<strong>{room.roomName}</strong>
							<span
								>{room.autoAssignRolesAndColors
									? $t.roomForm.autoAssign
									: $t.roomForm.chooseRoles}</span
							>
						</span>
						<span class="host" title={room.hostNickname}>
							<span class="host-label">{$t.publicRooms.host}</span>{room.hostNickname}
						</span>
					</button>
					<span class="count">{room.playerCount}/{room.maxPlayers}</span>
					<button
						type="button"
						class="btn-quiet"
						aria-label={$t.publicRooms.joinRoom(room.roomName)}
						disabled={joiningRoom !== null}
						onclick={() => join(room.roomName)}
						>{joiningRoom === room.roomName ? $t.roomForm.joining : $t.publicRooms.join}</button
					>
				</li>
			{/each}
		</ul>
	{/if}
</section>

<style>
	/* 外觀與下方的公告區一致 */
	.public-rooms {
		box-sizing: border-box;
		width: 100%;
		max-width: 42rem;
		margin: 0 auto 2rem;
		padding: 0.75rem 1.25rem;
		border: 1px solid hsl(var(--secondary) / 0.4);
		border-radius: 0.5rem;
		background: hsl(var(--background) / 0.7);
		text-align: left;
	}
	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		min-height: 44px;
	}
	h2 {
		margin: 0;
		color: hsl(var(--secondary));
		font-size: 1.125rem;
		font-weight: 600;
	}
	header span {
		color: hsl(var(--foreground) / 0.7);
		font-size: 0.8125rem;
	}
	p {
		margin: 0;
		line-height: 1.6;
	}
	.notice {
		padding-bottom: 0.75rem;
		color: #dec18a;
		overflow-wrap: anywhere;
	}
	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li {
		display: flex;
		align-items: center;
		gap: 0.875rem;
		padding: 0.75rem 0;
		border-top: 1px solid hsl(var(--secondary) / 0.2);
	}
	.details {
		flex: 1;
		min-width: 0;
		min-height: 44px;
		padding: 0;
		border: 0;
		background: transparent;
		color: inherit;
		font-size: 0.875rem;
		line-height: 1.6;
		text-align: left;
		cursor: pointer;
	}
	.details:focus-visible {
		outline: 2px solid hsl(var(--secondary));
		outline-offset: 2px;
	}
	.room {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0 0.75rem;
	}
	strong {
		font-size: 1.125rem;
		letter-spacing: 0.05em;
	}
	.host {
		display: block;
		overflow: hidden;
		color: hsl(var(--foreground) / 0.8);
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.host-label {
		margin-right: 0.75rem;
	}
	[aria-expanded='true'] .host {
		overflow-wrap: anywhere;
		white-space: normal;
	}
	.count {
		font-size: 0.9375rem;
	}
	li .btn-quiet {
		padding-inline: 1rem;
		color: #dec18a;
	}
	.message {
		display: grid;
		justify-items: center;
		gap: 0.75rem;
		padding: 1.5rem 0;
		border-top: 1px solid hsl(var(--secondary) / 0.2);
		text-align: center;
	}
</style>
