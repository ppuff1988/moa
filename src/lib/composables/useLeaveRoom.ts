import { useI18n } from '$lib/i18n';
import { resolveText, type DisplayText } from '$lib/i18n/display-text';
import type { Messages } from '$lib/i18n/messages/zh-TW';
import { get, writable } from 'svelte/store';

/** 須在元件初始化時呼叫。 */
export function useLeaveRoom() {
	const t = useI18n();
	const showLeaveConfirmModal = writable(false);
	const isLeavingRoom = writable(false);

	function showAlert(message: DisplayText) {
		alert(resolveText(message, get(t)));
	}

	function openLeaveConfirmModal() {
		showLeaveConfirmModal.set(true);
	}

	function closeLeaveConfirmModal() {
		showLeaveConfirmModal.set(false);
	}

	function handleLeaveRoom() {
		openLeaveConfirmModal();
	}

	async function handleConfirmLeave(roomName: string, onSuccess?: () => void) {
		const success = await confirmLeaveRoom(roomName);
		if (success && onSuccess) {
			onSuccess();
		}
	}

	async function confirmLeaveRoom(roomName: string) {
		showLeaveConfirmModal.set(false);
		isLeavingRoom.set(true);

		try {
			const response = await fetch(`/api/room/${encodeURIComponent(roomName)}/leave`, {
				method: 'POST',
				credentials: 'include'
			});

			if (response.ok) {
				window.location.href = '/';
				return true;
			} else {
				const data = await response.json();
				showAlert(data.message || ((m: Messages) => m.leaveRoom.failed));
				return false;
			}
		} catch (error) {
			console.error('離開房間錯誤:', error);
			showAlert((m) => m.leaveRoom.error);
			return false;
		} finally {
			isLeavingRoom.set(false);
		}
	}

	return {
		showLeaveConfirmModal,
		isLeavingRoom,
		handleLeaveRoom,
		handleConfirmLeave,
		closeLeaveConfirmModal,
		confirmLeaveRoom
	};
}
