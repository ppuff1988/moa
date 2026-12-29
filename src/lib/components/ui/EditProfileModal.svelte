<script lang="ts">
	import { useI18n } from '$lib/i18n';
	import { resolveText, type DisplayText } from '$lib/i18n/display-text';
	import type { Messages } from '$lib/i18n/messages/zh-TW';
	import { createEventDispatcher } from 'svelte';

	const t = useI18n();

	export let isOpen = false;
	export let nickname = '';
	export let email = '';
	export let avatar: string | null = null;

	const dispatch = createEventDispatcher();

	let localNickname = nickname;
	let localAvatar = avatar;
	let isSubmitting = false;
	let errorMessage: DisplayText = '';

	$: if (isOpen) {
		localNickname = nickname;
		localAvatar = avatar;
		errorMessage = '';
	}

	function close() {
		if (!isSubmitting) {
			dispatch('close');
		}
	}

	async function handleSubmit() {
		if (!localNickname.trim()) {
			errorMessage = (m) => m.editProfile.nicknameRequired;
			return;
		}

		if (localNickname.trim().length > 50) {
			errorMessage = (m) => m.editProfile.nicknameTooLong;
			return;
		}

		isSubmitting = true;
		errorMessage = '';

		try {
			const response = await fetch('/api/user/profile', {
				method: 'PUT',
				headers: {
					'Content-Type': 'application/json'
				},
				credentials: 'include',
				body: JSON.stringify({
					nickname: localNickname.trim(),
					avatar: localAvatar
				})
			});

			if (!response.ok) {
				const data = await response.json();
				errorMessage = data.error || ((m: Messages) => m.editProfile.updateFailed);
				return;
			}

			const updatedUser = await response.json();
			dispatch('save', updatedUser);
			close();
		} catch (error) {
			errorMessage = error instanceof Error ? error.message : (m) => m.editProfile.updateRetry;
		} finally {
			isSubmitting = false;
		}
	}

	function handleBackdropClick(e: MouseEvent) {
		if (e.target === e.currentTarget) {
			close();
		}
	}
</script>

{#if isOpen}
	<div class="modal-backdrop" on:click={handleBackdropClick} role="presentation">
		<div class="modal-content">
			<div class="modal-header">
				<h2>{$t.editProfile.title}</h2>
				<button class="close-btn" on:click={close} disabled={isSubmitting}>×</button>
			</div>

			<form on:submit|preventDefault={handleSubmit}>
				<div class="form-group">
					<label for="email">{$t.editProfile.email}</label>
					<input id="email" type="email" value={email} disabled class="input-disabled" />
					<p class="help-text">{$t.editProfile.emailLocked}</p>
				</div>

				<div class="form-group">
					<label for="nickname">{$t.editProfile.nickname} <span class="required">*</span></label>
					<input
						id="nickname"
						type="text"
						bind:value={localNickname}
						placeholder={$t.editProfile.nicknamePlaceholder}
						maxlength="50"
						disabled={isSubmitting}
						required
					/>
				</div>

				<div class="form-group">
					<label for="avatar">{$t.editProfile.avatarUrl}</label>
					<input
						id="avatar"
						type="url"
						bind:value={localAvatar}
						placeholder="https://lh3.googleusercontent.com/..."
						disabled={isSubmitting}
					/>
					<p class="help-text">{$t.editProfile.avatarHint}</p>
				</div>

				{#if errorMessage}
					<div class="error-message">{resolveText(errorMessage, $t)}</div>
				{/if}

				<div class="modal-footer">
					<button type="button" class="btn btn-secondary" on:click={close} disabled={isSubmitting}>
						{$t.common.cancel}
					</button>
					<button type="submit" class="btn btn-primary" disabled={isSubmitting}>
						{isSubmitting ? $t.editProfile.saving : $t.editProfile.save}
					</button>
				</div>
			</form>
		</div>
	</div>
{/if}

<style>
	.modal-backdrop {
		position: fixed;
		top: 0;
		left: 0;
		right: 0;
		bottom: 0;
		background: rgba(0, 0, 0, 0.6);
		backdrop-filter: blur(4px);
		display: flex;
		align-items: center;
		justify-content: center;
		z-index: 1000;
		padding: 1rem;
	}

	.modal-content {
		background: hsl(var(--background));
		border-radius: calc(var(--radius) * 2);
		box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
		max-width: 500px;
		width: 100%;
		max-height: 90vh;
		overflow-y: auto;
		animation: slideIn 0.3s ease-out;
	}

	@keyframes slideIn {
		from {
			opacity: 0;
			transform: translateY(-20px);
		}
		to {
			opacity: 1;
			transform: translateY(0);
		}
	}

	.modal-header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 1.5rem;
		border-bottom: 1px solid hsl(var(--foreground) / 0.1);
	}

	.modal-header h2 {
		margin: 0;
		font-size: 1.5rem;
		font-weight: 600;
		color: hsl(var(--foreground));
	}

	.close-btn {
		background: none;
		border: none;
		font-size: 2rem;
		line-height: 1;
		color: hsl(var(--foreground) / 0.5);
		cursor: pointer;
		padding: 0;
		width: 2rem;
		height: 2rem;
		display: flex;
		align-items: center;
		justify-content: center;
		border-radius: var(--radius);
		transition: all 0.2s;
	}

	.close-btn:hover:not(:disabled) {
		background: hsl(var(--foreground) / 0.1);
		color: hsl(var(--foreground));
	}

	.close-btn:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}

	form {
		padding: 1.5rem;
	}

	.form-group {
		margin-bottom: 1.5rem;
	}

	.form-group:last-of-type {
		margin-bottom: 0;
	}

	label {
		display: block;
		margin-bottom: 0.5rem;
		font-weight: 500;
		color: hsl(var(--foreground));
		font-size: 0.95rem;
	}

	.required {
		color: #ef4444;
	}

	input {
		width: 100%;
		padding: 0.75rem 1rem;
		border: 1px solid hsl(var(--foreground) / 0.2);
		border-radius: var(--radius);
		background: hsl(var(--background));
		color: hsl(var(--foreground));
		font-size: 1rem;
		transition: all 0.2s;
	}

	input:focus {
		outline: none;
		border-color: hsl(var(--primary));
		box-shadow: 0 0 0 3px hsl(var(--primary) / 0.1);
	}

	input:disabled {
		opacity: 0.6;
		cursor: not-allowed;
	}

	.input-disabled {
		background: hsl(var(--foreground) / 0.05);
		color: hsl(var(--foreground) / 0.6);
	}

	.help-text {
		margin-top: 0.5rem;
		font-size: 0.85rem;
		color: hsl(var(--foreground) / 0.6);
	}

	.error-message {
		padding: 0.75rem 1rem;
		background: #fef2f2;
		border: 1px solid #fecaca;
		border-radius: var(--radius);
		color: #dc2626;
		font-size: 0.9rem;
		margin-bottom: 1rem;
	}

	.modal-footer {
		display: flex;
		justify-content: flex-end;
		gap: 0.75rem;
		padding: 1.5rem;
		border-top: 1px solid hsl(var(--foreground) / 0.1);
		margin: 0 -1.5rem -1.5rem;
	}

	.btn {
		padding: 0.75rem 1.5rem;
		border: none;
		border-radius: var(--radius);
		font-weight: 500;
		font-size: 1rem;
		cursor: pointer;
		transition: all 0.2s;
	}

	.btn:disabled {
		opacity: 0.6;
		cursor: not-allowed;
	}

	.btn-secondary {
		background: hsl(var(--foreground) / 0.1);
		color: hsl(var(--foreground));
	}

	.btn-secondary:hover:not(:disabled) {
		background: hsl(var(--foreground) / 0.15);
	}

	.btn-primary {
		background: hsl(var(--primary));
		color: white;
	}

	.btn-primary:hover:not(:disabled) {
		background: hsl(var(--primary) / 0.9);
		transform: translateY(-1px);
		box-shadow: 0 4px 12px hsl(var(--primary) / 0.3);
	}

	@media (max-width: 640px) {
		.modal-content {
			max-width: 100%;
			border-radius: calc(var(--radius) * 1.5);
		}

		.modal-header,
		form,
		.modal-footer {
			padding: 1rem;
		}

		.modal-header h2 {
			font-size: 1.25rem;
		}

		.btn {
			padding: 0.625rem 1.25rem;
			font-size: 0.9rem;
		}
	}
</style>
