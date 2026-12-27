<script lang="ts">
	import { onMount } from 'svelte';
	import { useI18n } from '$lib/i18n';
	import { resolveText, type DisplayText } from '$lib/i18n/display-text';
	import { discussionRequest } from '$lib/services/discussionService';
	import type { SeatingMode } from '$lib/types/discussion';
	const t = useI18n();
	let {
		roomName,
		currentUserId,
		isHost,
		onready
	}: {
		roomName: string;
		currentUserId?: number;
		isHost: boolean;
		onready?: (ready: boolean) => void;
	} = $props();
	type Seats = {
		seatingMode: SeatingMode;
		seatOrder: number[] | null;
		editable: boolean;
		players: Array<{ id: number; userId: number; nickname: string; isHost: boolean }>;
	};
	let data = $state<Seats | null>(null);
	let order: number[] = $state([]);
	let dirty = $state(false);
	let saving = $state(false);
	let message = $state<DisplayText>('');
	let stopped = false;
	let sequence = 0;
	const name = (id: number) => data?.players.find((p) => p.id === id)?.nickname ?? $t.common.player;
	const myId = $derived(data?.players.find((p) => p.userId === currentUserId)?.id);
	const myIndex = $derived(data?.seatOrder?.indexOf(myId ?? -1) ?? -1);
	$effect(() => {
		onready?.(!!data && !saving && !dirty && (data.seatingMode === 'random' || !!data.seatOrder));
	});
	async function refresh() {
		const request = ++sequence;
		try {
			const next = await discussionRequest<Seats>(roomName, 'seating');
			if (stopped || request !== sequence) return;
			const changedRoster =
				data && data.players.map((p) => p.id).join() !== next.players.map((p) => p.id).join();
			if (!dirty || changedRoster) {
				order =
					next.seatOrder ??
					[...next.players].sort((a, b) => Number(b.isHost) - Number(a.isHost)).map((p) => p.id);
				dirty = false;
			}
			data = next;
			if (changedRoster) message = (m) => m.seating.rosterChanged;
		} catch (err) {
			if (stopped || request !== sequence) return;
			message = err instanceof Error ? err.message : (m) => m.seating.loadFailed;
		}
	}
	function move(index: number, direction: number) {
		const next = [...order];
		[next[index], next[index + direction]] = [next[index + direction], next[index]];
		order = next;
		dirty = true;
		message = '';
	}
	async function save() {
		saving = true;
		++sequence;
		try {
			await discussionRequest(roomName, 'seating', { seatOrder: order });
			dirty = false;
			message = (m) => m.seating.saved;
			await refresh();
		} catch (err) {
			message = err instanceof Error ? err.message : (m) => m.seating.saveFailed;
		} finally {
			saving = false;
		}
	}
	onMount(() => {
		let timer: ReturnType<typeof setTimeout> | undefined;
		// 前一筆完成後才排下一次，避免回應慢於輪詢間隔時每筆都被視為過期。
		async function poll() {
			if (!saving) await refresh();
			if (!stopped) timer = setTimeout(poll, 5000);
		}
		void poll();
		return () => {
			stopped = true;
			clearTimeout(timer);
		};
	});
</script>

<section class="seating" aria-label={$t.seating.heading}>
	<h2>{$t.seating.heading}</h2>
	{#if data?.seatingMode === 'random'}
		<p>{$t.seating.randomDescription}</p>
	{:else if data}
		<p>{$t.seating.manualDescription}</p>
		{#if isHost && data.editable}
			<ol>
				{#each order as id, index (id)}<li>
						<span>{index + 1}. {name(id)}</span>
						<button
							type="button"
							aria-label={$t.seating.moveForward(name(id))}
							disabled={index === 0 || saving}
							onclick={() => move(index, -1)}>↑</button
						>
						<button
							type="button"
							aria-label={$t.seating.moveBackward(name(id))}
							disabled={index === order.length - 1 || saving}
							onclick={() => move(index, 1)}>↓</button
						>
					</li>{/each}
			</ol>
			<button type="button" class="save" disabled={saving || order.length < 2} onclick={save}
				>{saving ? $t.seating.saving : $t.seating.confirmSeats}</button
			>
			{#if dirty}<p>{$t.seating.unsavedChanges}</p>{/if}
		{:else if data.seatOrder}
			<p>{$t.seating.circle(data.seatOrder.map(name).join(' → '))}</p>
		{:else}<p>{$t.seating.waitingForHost}</p>{/if}
		{#if data.seatOrder && myIndex >= 0}
			<p class="neighbours">
				{$t.seating.yourLeft}<strong
					>{name(data.seatOrder[(myIndex + 1) % data.seatOrder.length])}</strong
				><br />
				{$t.seating.yourRight}<strong
					>{name(
						data.seatOrder[(myIndex - 1 + data.seatOrder.length) % data.seatOrder.length]
					)}</strong
				>
			</p>
		{/if}
	{/if}
	{#if message}<p role="status">{resolveText(message, $t)}</p>{/if}
</section>

<style>
	.seating {
		padding: 1rem;
		margin-bottom: 1rem;
		border: 1px solid #79633c;
		border-radius: 12px;
		background: #24221ee6;
		color: #f5f1e8;
	}
	h2 {
		font-size: 1.1rem;
		margin: 0 0 0.5rem;
		color: #c6a664;
	}
	p {
		line-height: 1.6;
		margin: 0.5rem 0;
		overflow-wrap: anywhere;
	}
	ol {
		list-style: none;
		margin: 1rem 0;
		padding: 0;
		display: grid;
		gap: 8px;
	}
	li {
		display: flex;
		gap: 8px;
		align-items: center;
		border-bottom: 1px solid #ffffff18;
		padding-bottom: 8px;
	}
	li span {
		flex: 1;
		min-width: 0;
		overflow-wrap: anywhere;
	}
	button {
		min-width: 44px;
		min-height: 44px;
		border: 1px solid #79633c;
		border-radius: 8px;
		background: transparent;
		color: #f5f1e8;
		cursor: pointer;
	}
	button:disabled {
		opacity: 0.4;
		cursor: default;
	}
	.save {
		background: #c6a664;
		color: #1c1b19;
		padding: 0.5rem 1rem;
	}
	.neighbours {
		border-top: 1px solid #79633c;
		padding-top: 0.75rem;
	}
</style>
