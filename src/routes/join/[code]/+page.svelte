<script lang="ts">
	import { goto } from '$app/navigation';
	import LoadingSpinner from '$lib/components/ui/LoadingSpinner.svelte';
	import { useI18n } from '$lib/i18n';
	import { resolveText, type DisplayText } from '$lib/i18n/display-text';
	import { addNotification } from '$lib/stores/notifications';
	import type { InviteJoinFailure, InviteJoinSuccess } from '$lib/types/invite';
	import { getLoginPath } from '$lib/utils/returnPath';
	import { getDisplayRoomName, getRoomPath } from '$lib/utils/roomPath';
	import { onMount } from 'svelte';
	import type { PageData } from './$types';

	const t = useI18n();
	let { data }: { data: PageData } = $props();

	type Problem =
		| { kind: 'invalid' | 'full' | 'started' }
		| { kind: 'failed'; message: DisplayText }
		| Extract<InviteJoinFailure, { reason: 'otherRoom' }>;

	let joinProblem = $state<Problem | null>(null);
	const problem = $derived<Problem | null>(
		joinProblem ?? (data.invite ? null : { kind: 'invalid' })
	);
	let isLeaving = $state(false);
	let disposed = false;
	const loginPath = $derived(getLoginPath(`/join/${data.code}`));
	const roomName = $derived(data.invite?.roomName ?? '');
	const otherRoom = $derived(problem && 'reason' in problem ? problem.currentRoom : null);

	const view = $derived.by((): { heading: string; message: string } | null => {
		if (!problem) return null;
		if ('reason' in problem) {
			const current = getDisplayRoomName(problem.currentRoom.roomName);
			return {
				heading: $t.invite.otherRoomTitle,
				message: $t.invite.otherRoomMessage(current, roomName)
			};
		}
		switch (problem.kind) {
			case 'full':
				return { heading: $t.invite.fullTitle, message: $t.invite.fullMessage(roomName) };
			case 'started':
				return { heading: $t.invite.startedTitle, message: $t.invite.startedMessage(roomName) };
			case 'invalid':
				return { heading: $t.invite.invalidTitle, message: $t.invite.invalidMessage };
			case 'failed':
				return { heading: $t.invite.failedTitle, message: resolveText(problem.message, $t) };
		}
	});

	async function join() {
		joinProblem = null;
		try {
			const response = await fetch('/api/room/join-by-invite', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				credentials: 'include',
				body: JSON.stringify({ code: data.code })
			});
			const result: unknown = await response.json();
			if (disposed) return;
			if (response.ok) {
				const { roomName: joinedRoom, status, joined } = result as InviteJoinSuccess;
				if (joined) addNotification((m) => m.invite.joined(joinedRoom), 'success');
				await goto(getRoomPath(joinedRoom, status), { replaceState: true });
				return;
			}
			if (response.status === 401) {
				await goto(loginPath, { replaceState: true, invalidateAll: true });
				return;
			}
			const failure = result as Partial<InviteJoinFailure>;
			if (failure.reason === 'otherRoom') {
				joinProblem = failure as Extract<InviteJoinFailure, { reason: 'otherRoom' }>;
			} else if (failure.reason) {
				joinProblem = { kind: failure.reason };
			} else {
				joinProblem = {
					kind: 'failed',
					message: failure.message || ((m) => m.roomForm.joinFailed)
				};
			}
		} catch {
			if (!disposed) joinProblem = { kind: 'failed', message: (m) => m.common.networkError };
		}
	}

	async function leaveAndJoin() {
		if (!otherRoom || isLeaving) return;
		isLeaving = true;
		try {
			const response = await fetch(`/api/room/${encodeURIComponent(otherRoom.roomName)}/leave`, {
				method: 'POST',
				credentials: 'include'
			});
			if (disposed) return;
			if (response.ok) await join();
			else {
				const result = await response.json();
				joinProblem = { kind: 'failed', message: result.message || ((m) => m.leaveRoom.failed) };
			}
		} catch {
			if (!disposed) joinProblem = { kind: 'failed', message: (m) => m.common.networkError };
		} finally {
			isLeaving = false;
		}
	}

	onMount(() => {
		if (data.invite) {
			if (data.isLoggedIn) void join();
			else void goto(loginPath, { replaceState: true });
		}
		return () => {
			disposed = true;
		};
	});
</script>

<main>
	{#if view}
		<section class="panel" role="alert">
			<h1>{view.heading}</h1>
			<p>{view.message}</p>
			<div class="actions">
				{#if otherRoom}
					<button type="button" class="btn-danger" disabled={isLeaving} onclick={leaveAndJoin}>
						{isLeaving ? $t.common.processing : $t.invite.leaveAndJoin}
					</button>
					<a class="btn-gold" href={getRoomPath(otherRoom.roomName, otherRoom.status)}
						>{$t.invite.backToRoom}</a
					>
				{:else}
					{#if problem && 'kind' in problem && problem.kind === 'failed'}
						<button type="button" class="btn-gold" onclick={join}>{$t.invite.retry}</button>
					{/if}
					<a
						class={problem && 'kind' in problem && problem.kind === 'failed'
							? 'btn-quiet'
							: 'btn-gold'}
						href="/">{$t.common.backToHome}</a
					>
				{/if}
			</div>
		</section>
	{:else}
		<div role="status">
			<LoadingSpinner message={$t.invite.joining(roomName)} />
			{#if !data.isLoggedIn}
				<noscript><a href={loginPath}>{$t.auth.login}</a></noscript>
			{/if}
		</div>
	{/if}
</main>

<style>
	main {
		position: relative;
		display: grid;
		place-items: center;
		min-height: 100vh;
		min-height: 100svh;
		padding: 1rem;
	}
	.panel {
		display: grid;
		gap: 0.75rem;
		box-sizing: border-box;
		width: min(100%, 26rem);
		padding: 1.25rem;
		border: 1px solid var(--panel-border);
		border-radius: 16px;
		background: var(--panel-bg);
		box-shadow: 0 16px 48px #00000080;
	}
	h1 {
		margin: 0;
		color: #f5f1e8;
		font-size: 1.25rem;
		font-weight: 700;
	}
	p {
		margin: 0;
		color: #d8d1c4;
		font-size: 1.0625rem;
		line-height: 1.6;
		overflow-wrap: anywhere;
		text-wrap: pretty;
	}
	.actions {
		display: grid;
		grid-auto-columns: minmax(0, 1fr);
		grid-auto-flow: column;
		gap: 0.75rem;
		margin-top: 0.5rem;
	}
	.actions > * {
		padding-inline: 0.75rem;
		text-align: center;
		text-decoration: none;
	}
	.actions a.btn-gold {
		color: #1a1a1a;
	}
	.actions a.btn-quiet {
		color: #f5f1e8;
	}
</style>
