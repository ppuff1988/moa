<script lang="ts">
	import { useI18n } from '$lib/i18n';
	import type { RoomInvite } from '$lib/types/invite';

	const t = useI18n();
	/** 從邀請連結來到登入或註冊頁時，說明完成後會進入哪個房間 */
	let { invite }: { invite: RoomInvite } = $props();
</script>

<div class="invite-notice" data-testid="invite-notice">
	<strong>{$t.invite.invitedBy(invite.hostNickname)}</strong>
	<span>{$t.invite.enterAfterLogin(invite.roomName)}</span>
</div>

<style>
	.invite-notice {
		display: grid;
		gap: 0.125rem;
		margin-bottom: 1.5rem;
		padding: 0.875rem 1rem;
		border: 1px solid var(--panel-border);
		border-radius: 0.75rem;
		background: var(--panel-bg);
		color: #d8d1c4;
		font-size: 0.9375rem;
		line-height: 1.5;
		text-align: center;
		overflow-wrap: anywhere;
		text-wrap: balance;
	}
	strong {
		color: #f5f1e8;
		font-size: 1.0625rem;
	}
</style>
