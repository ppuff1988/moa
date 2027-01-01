<script lang="ts">
	import Modal from '$lib/components/ui/Modal.svelte';
	import { useI18n } from '$lib/i18n';
	import { resolveText, type DisplayText } from '$lib/i18n/display-text';
	import { onDestroy } from 'svelte';

	const t = useI18n();
	/** 邀請朋友：取得連結後用系統的分享選單或複製傳出去 */
	let {
		roomName,
		playerCount,
		onClose
	}: {
		roomName: string;
		/** 人數變動時重新取得，踢出玩家後連結會換新 */
		playerCount: number;
		onClose: () => void;
	} = $props();

	let url = $state('');
	let error = $state<DisplayText>('');
	let copied = $state(false);
	let urlInput = $state<HTMLInputElement>();
	let copiedTimer: ReturnType<typeof setTimeout> | undefined;
	let request = 0;
	const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

	async function loadLink() {
		const current = ++request;
		error = '';
		try {
			const response = await fetch(`/api/room/${encodeURIComponent(roomName)}/invite`, {
				method: 'POST',
				credentials: 'include'
			});
			const data = await response.json();
			if (current !== request) return;
			if (response.ok) url = `${location.origin}/join/${data.code}`;
			else {
				url = '';
				error = data.message || ((m) => m.invite.loadFailed);
			}
		} catch {
			if (current !== request) return;
			url = '';
			error = (m) => m.common.networkError;
		}
	}

	$effect(() => {
		void playerCount;
		void loadLink();
	});

	onDestroy(() => {
		request++;
		clearTimeout(copiedTimer);
	});

	async function share() {
		error = '';
		try {
			await navigator.share({ text: $t.invite.shareText(roomName), url });
		} catch (cause) {
			// 使用者自己關閉分享選單
			if (cause instanceof DOMException && cause.name === 'AbortError') return;
			error = (m) => m.invite.shareFailed;
		}
	}

	async function copy() {
		error = '';
		try {
			await navigator.clipboard.writeText(url);
			copied = true;
			clearTimeout(copiedTimer);
			copiedTimer = setTimeout(() => (copied = false), 2500);
		} catch {
			// 部分 App 內建瀏覽器不允許寫入剪貼簿，改為選取文字讓使用者自行複製
			urlInput?.focus();
			urlInput?.select();
			error = (m) => m.invite.copyFailed;
		}
	}
</script>

<Modal isOpen title={$t.invite.heading} {onClose}>
	<div class="invite">
		<p>{$t.invite.description}</p>
		<input
			bind:this={urlInput}
			type="text"
			readonly
			value={url}
			aria-label={$t.invite.linkLabel}
			placeholder={error ? '' : $t.invite.loadingLink}
			onfocus={(event) => event.currentTarget.select()}
		/>
		{#if error}
			<p class="error" role="alert">{resolveText(error, $t)}</p>
		{/if}
		{#if !url && error}
			<button type="button" class="btn-gold" onclick={loadLink}>{$t.invite.retry}</button>
		{:else}
			{#if canShare}
				<button type="button" class="btn-gold" disabled={!url} onclick={share}>
					<svg
						width="20"
						height="20"
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						stroke-width="2"
						stroke-linecap="round"
						stroke-linejoin="round"
						aria-hidden="true"
					>
						<path d="M12 15V3M7 8l5-5 5 5M5 12v8h14v-8"></path>
					</svg>
					{$t.invite.share}
				</button>
			{/if}
			<button
				type="button"
				class={canShare ? 'btn-quiet' : 'btn-gold'}
				disabled={!url}
				onclick={copy}
			>
				<span aria-live="polite">{copied ? `✓ ${$t.invite.copied}` : $t.invite.copy}</span>
			</button>
		{/if}
		<p class="note">{$t.invite.note}</p>
	</div>
</Modal>

<style>
	.invite {
		display: grid;
		gap: 0.75rem;
	}
	.invite p {
		margin: 0;
		font-size: 1.0625rem;
		text-wrap: pretty;
	}
	.invite .note {
		color: #c8c1b4;
		font-size: 0.875rem;
	}
	.invite .error {
		color: var(--claim-fake);
		font-size: 1rem;
	}
	input {
		box-sizing: border-box;
		width: 100%;
		min-width: 0;
		min-height: 48px;
		padding: 0.625rem 0.875rem;
		border: 1px solid var(--panel-border);
		border-radius: 0.5rem;
		background: #ffffff0f;
		color: #fff;
		font-size: 1rem;
		text-overflow: ellipsis;
	}
	input::placeholder {
		color: #a9a294;
	}
	input:focus {
		border-color: #dec18a;
		outline: none;
		box-shadow: 0 0 0 2px #dec18a66;
	}
</style>
