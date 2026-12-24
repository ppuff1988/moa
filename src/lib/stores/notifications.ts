import type { DisplayText } from '$lib/i18n/display-text';
import { writable } from 'svelte/store';

export interface Notification {
	id: string;
	message: DisplayText;
	type: 'success' | 'info' | 'warning' | 'error';
	duration?: number;
}

export const notifications = writable<Notification[]>([]);

// 追蹤當前遊戲狀態，用於決定通知位置
export const currentGameStatus = writable<string>('waiting');

export function addNotification(
	message: DisplayText,
	type: 'success' | 'info' | 'warning' | 'error' = 'info',
	duration: number = 3000
) {
	const id = Date.now().toString() + Math.random().toString(36).substr(2, 9);
	const notification: Notification = { id, message, type, duration };

	notifications.update((n) => [...n, notification]);

	return id;
}

export function removeNotification(id: string) {
	notifications.update((n) => n.filter((notification) => notification.id !== id));
}
