import type { DisplayText } from '$lib/i18n/display-text';
import { writable } from 'svelte/store';

export type NotificationType = 'success' | 'info' | 'warning' | 'error';

export interface Notification {
	id: number;
	message: DisplayText;
	type: NotificationType;
}

/** 畫面上最多同時顯示幾則 */
const MAX_VISIBLE = 2;

export const notifications = writable<Notification[]>([]);

const timers = new Map<number, ReturnType<typeof setTimeout>>();
let nextId = 0;

/**
 * 顯示一則短暫訊息。同類型的新訊息會取代舊的，避免越堆越多。
 * 計時放在這裡而不是元件內，換頁後仍會準時消失。
 */
export function addNotification(
	message: DisplayText,
	type: NotificationType = 'info',
	duration: number = 3000
) {
	const id = ++nextId;

	notifications.update((current) => {
		const next = [...current.filter((item) => item.type !== type), { id, message, type }].slice(
			-MAX_VISIBLE
		);
		for (const item of current) if (!next.includes(item)) clearTimer(item.id);
		return next;
	});
	timers.set(
		id,
		setTimeout(() => removeNotification(id), duration)
	);

	return id;
}

export function removeNotification(id: number) {
	clearTimer(id);
	notifications.update((current) => current.filter((item) => item.id !== id));
}

function clearTimer(id: number) {
	clearTimeout(timers.get(id));
	timers.delete(id);
}
