<script lang="ts">
	import Modal from '$lib/components/ui/Modal.svelte';
	import PasswordInput from '$lib/components/ui/PasswordInput.svelte';
	import { useI18n } from '$lib/i18n';
	import { resolveText, type DisplayText } from '$lib/i18n/display-text';
	import type { Messages } from '$lib/i18n/messages/zh-TW';
	import { joinRoom } from '$lib/utils/join-room';
	import { parseDiscordInvite } from '$lib/utils/discord-invite';
	import DiscordLinkField from './DiscordLinkField.svelte';
	import RoomSettings, { type RoomSettingsValue } from './RoomSettings.svelte';

	const t = useI18n();

	export let mode: 'create' | 'join' = 'create';
	export let onCancel: () => void;
	/** 從分享的房間連結進來時，預先填好的房號 */
	export let initialRoomName = '';
	/** 上次填寫的 Discord 連結，可修改或清除 */
	export let defaultDiscordInvite = '';

	let roomName = initialRoomName;
	let roomPassword = '';
	let discordInvite = defaultDiscordInvite;
	let settings: RoomSettingsValue = {
		isPublic: false,
		autoAssignRolesAndColors: false,
		seatingMode: 'random',
		onlineVotingEnabled: false
	};
	let error: DisplayText = '';
	let isLoading = false;

	$: title = mode === 'create' ? $t.roomForm.create : $t.roomForm.join;
	$: submitText = mode === 'create' ? $t.roomForm.create : $t.roomForm.join;
	$: needsPassword = mode === 'create' && !settings.isPublic;
	$: canSubmit =
		mode === 'join' ||
		(discordInvite.trim() ? parseDiscordInvite(discordInvite) !== null : !settings.isPublic);
	$: loadingText = mode === 'create' ? $t.roomForm.creating : $t.roomForm.joining;

	/** 建立成功時前往大廳；失敗時回傳要顯示的原因 */
	async function createRoom(): Promise<DisplayText> {
		const { isPublic, autoAssignRolesAndColors, seatingMode, onlineVotingEnabled } = settings;
		const response = await fetch('/api/room/create', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			credentials: 'include',
			body: JSON.stringify({
				isPublic,
				discordInviteUrl: discordInvite.trim() || null,
				...(isPublic
					? {}
					: {
							password: roomPassword,
							autoAssignRolesAndColors,
							seatingMode,
							onlineVotingEnabled
						})
			})
		});
		const result = await response.json();
		if (!response.ok) return result.message || ((m: Messages) => m.roomForm.createFailed);
		window.location.href = `/room/${encodeURIComponent(result.roomName)}/lobby`;
		return '';
	}

	function validate(): DisplayText {
		if (mode === 'join' && !roomName.trim()) return (m) => m.roomForm.roomNameRequired;
		// 加入時還不知道是不是公開房，密碼留空由伺服器判斷
		if (needsPassword && !roomPassword.trim()) return (m) => m.roomForm.passwordRequired;
		if ((needsPassword || roomPassword) && roomPassword.length < 3) {
			return (m) => m.roomForm.passwordTooShort;
		}
		return '';
	}

	async function handleSubmit() {
		if (isLoading) return;

		error = validate();
		if (error) return;

		isLoading = true;
		try {
			if (mode === 'create') {
				error = await createRoom();
			} else {
				const result = await joinRoom(roomName.trim(), roomPassword);
				if (!result.ok) error = result.message;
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
	<form on:submit|preventDefault={handleSubmit} class="room-form panel-form">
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

		{#if mode === 'create'}
			<RoomSettings value={settings} disabled={isLoading} onchange={(next) => (settings = next)} />
		{/if}

		{#if mode === 'join' || needsPassword}
			<PasswordInput
				id="roomPassword"
				bind:value={roomPassword}
				label={$t.roomForm.password}
				placeholder={mode === 'create'
					? $t.roomForm.newPasswordPlaceholder
					: $t.roomForm.publicRoomNoPassword}
				required={needsPassword}
				disabled={isLoading}
				autocomplete="new-password"
			/>
		{/if}

		{#if mode === 'create'}
			<div class="discord">
				<DiscordLinkField
					id="discordInvite"
					value={discordInvite}
					label={settings.isPublic ? $t.discord.label : $t.discord.labelOptional}
					hint={defaultDiscordInvite && discordInvite === defaultDiscordInvite
						? $t.discord.filledHint
						: $t.discord.privacyHint}
					required={settings.isPublic}
					disabled={isLoading}
					onchange={(next) => (discordInvite = next)}
				/>
				{#if settings.isPublic}<p class="fixed-rules">{$t.roomForm.publicRoomFixed}</p>{/if}
			</div>
		{/if}

		{#if error}
			<p class="error-message" role="alert">{resolveText(error, $t)}</p>
		{/if}

		<div class="actions">
			<button type="button" class="btn-quiet" on:click={onCancel} disabled={isLoading}>
				{$t.common.cancel}
			</button>
			<button type="submit" class="btn-gold" disabled={isLoading || !canSubmit}>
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
	.discord {
		display: grid;
		gap: 0.25rem;
	}
	.room-form .fixed-rules {
		margin: 0;
		color: #dec18a;
		font-size: 0.875rem;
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
