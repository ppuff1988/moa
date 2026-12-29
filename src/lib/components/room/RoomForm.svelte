<script lang="ts">
	import Modal from '$lib/components/ui/Modal.svelte';
	import PasswordInput from '$lib/components/ui/PasswordInput.svelte';
	import { useI18n } from '$lib/i18n';
	import { resolveText, type DisplayText } from '$lib/i18n/display-text';
	import type { Messages } from '$lib/i18n/messages/zh-TW';
	import RoomSettings, { type RoomSettingsValue } from './RoomSettings.svelte';

	const t = useI18n();

	export let mode: 'create' | 'join' = 'create';
	export let onCancel: () => void;
	/** 從分享的房間連結進來時，預先填好的房號 */
	export let initialRoomName = '';

	let roomName = initialRoomName;
	let roomPassword = '';
	let settings: RoomSettingsValue = {
		autoAssignRolesAndColors: false,
		seatingMode: 'random',
		onlineVotingEnabled: false
	};
	let error: DisplayText = '';
	let isLoading = false;

	$: title = mode === 'create' ? $t.roomForm.create : $t.roomForm.join;
	$: submitText = mode === 'create' ? $t.roomForm.create : $t.roomForm.join;
	$: loadingText = mode === 'create' ? $t.roomForm.creating : $t.roomForm.joining;

	async function handleSubmit() {
		if (isLoading) return;

		error = '';

		// 創建模式只需要密碼，加入模式需要房間名稱和密碼
		if (mode === 'join') {
			if (!roomName.trim()) {
				error = (m) => m.roomForm.roomNameRequired;
				return;
			}
		}

		if (!roomPassword.trim()) {
			error = (m) => m.roomForm.passwordRequired;
			return;
		}

		if (roomPassword.length < 3) {
			error = (m) => m.roomForm.passwordTooShort;
			return;
		}

		isLoading = true;

		try {
			const apiEndpoint = mode === 'create' ? '/api/room/create' : '/api/room/join';
			const body =
				mode === 'create'
					? { password: roomPassword, ...settings }
					: { roomName: roomName.trim(), password: roomPassword };

			const response = await fetch(apiEndpoint, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json'
				},
				credentials: 'include',
				body: JSON.stringify(body)
			});

			if (response.ok) {
				const result = await response.json();

				// 成功後導向房間大廳 - 使用API返回的房間名稱
				const targetRoomName = mode === 'create' ? result.roomName : roomName.trim();
				window.location.href = `/room/${encodeURIComponent(targetRoomName)}/lobby`;
			} else {
				const result = await response.json();
				console.error('API 錯誤回應:', result);
				error =
					result.message ||
					((m: Messages) => (mode === 'create' ? m.roomForm.createFailed : m.roomForm.joinFailed));
			}
		} catch (err) {
			console.error('請求錯誤:', err);
			error = (m) => m.common.networkError;
		} finally {
			isLoading = false;
		}
	}
</script>

<Modal isOpen {title} onClose={() => !isLoading && onCancel()}>
	<form on:submit|preventDefault={handleSubmit} class="room-form">
		{#if mode === 'join'}
			<div class="field">
				<label for="roomName">{$t.roomForm.roomName}</label>
				<input
					id="roomName"
					type="text"
					inputmode="numeric"
					bind:value={roomName}
					required
					disabled={isLoading}
					autocomplete="off"
					placeholder={$t.roomForm.roomNamePlaceholder}
				/>
			</div>
		{/if}

		<PasswordInput
			id="roomPassword"
			bind:value={roomPassword}
			label={$t.roomForm.password}
			placeholder={mode === 'create'
				? $t.roomForm.newPasswordPlaceholder
				: $t.roomForm.passwordPlaceholder}
			disabled={isLoading}
			autocomplete="new-password"
		/>

		{#if mode === 'create'}
			<RoomSettings value={settings} disabled={isLoading} onchange={(next) => (settings = next)} />
		{/if}

		{#if error}
			<p class="error-message" role="alert">{resolveText(error, $t)}</p>
		{/if}

		<div class="actions">
			<button type="button" class="btn-quiet" on:click={onCancel} disabled={isLoading}>
				{$t.common.cancel}
			</button>
			<button type="submit" class="btn-gold" disabled={isLoading}>
				{isLoading ? loadingText : submitText}
			</button>
		</div>
	</form>
</Modal>

<style>
	.room-form {
		display: grid;
		gap: 1rem;
	}
	.field {
		display: grid;
		gap: 0.375rem;
	}
	/* 密碼欄位與登入頁共用元件，在這裡改成深色視窗的樣式 */
	.room-form :global(label) {
		color: #f5f1e8;
		font-size: 1rem;
		font-weight: 700;
	}
	.room-form :global(input) {
		box-sizing: border-box;
		width: 100%;
		min-height: 48px;
		padding: 0.625rem 1rem;
		border: 1px solid var(--panel-border);
		border-radius: 0.5rem;
		background: #ffffff0f;
		color: #fff;
		font-size: 1rem;
	}
	.room-form :global(input::placeholder) {
		color: #a9a294;
	}
	.room-form :global(input:focus) {
		border-color: #dec18a;
		outline: none;
		box-shadow: 0 0 0 2px #dec18a66;
	}
	.room-form :global(.password-input-wrapper input) {
		padding-right: 3.25rem;
	}
	.room-form :global(.toggle-password) {
		right: 0.125rem;
		width: 44px;
		height: 44px;
		color: #c8c1b4;
		opacity: 1;
	}
	.room-form .error-message {
		margin: 0;
		color: var(--claim-fake);
		line-height: 1.5;
	}
	.actions {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.75rem;
	}
	.actions button {
		padding-inline: 0.75rem;
	}
</style>
