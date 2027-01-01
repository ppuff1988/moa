import type { DisplayText } from '$lib/i18n/display-text';
import { createLatestRequestTracker } from '$lib/utils/latestRequest';
import type { Socket } from 'socket.io-client';
import { writable } from 'svelte/store';

const RETRY_DELAY = 5000;

/**
 * 房間的 Discord 連結。連結只存在使用中的畫面，由房內成員自行讀取；
 * 即時事件只通知有變更，不帶內容。
 */
export function useRoomDiscord(roomName: string) {
	const inviteUrl = writable<string | null>(null);
	/** 只有現任房主可以更換 */
	const canEdit = writable(false);

	const endpoint = `/api/room/${encodeURIComponent(roomName)}/discord`;
	const requests = createLatestRequestTracker();
	let retryTimer: ReturnType<typeof setTimeout> | undefined;
	let socket: Socket | null = null;
	let isDisposed = false;

	/** 離房、被移出或房間結束：清掉連結，並丟棄還沒回來的回應 */
	function clear() {
		requests.invalidate();
		clearTimeout(retryTimer);
		inviteUrl.set(null);
		canEdit.set(false);
	}

	async function load() {
		if (isDisposed) return;
		clearTimeout(retryTimer);
		const request = requests.start();
		try {
			const response = await fetch(endpoint, { credentials: 'include' });
			if (!requests.isLatest(request)) return;
			// 不再是成員或房間已結束，不重試
			if (response.status >= 400 && response.status < 500) return clear();
			if (!response.ok) throw new Error(`HTTP ${response.status}`);
			const data = await response.json();
			if (!requests.isLatest(request)) return;
			inviteUrl.set(data.discordInviteUrl);
			canEdit.set(data.canEdit);
		} catch {
			if (requests.isLatest(request)) retryTimer = setTimeout(load, RETRY_DELAY);
		}
	}

	/** 儲存成功回傳 null，失敗回傳要顯示的原因 */
	async function save(next: string | null): Promise<DisplayText | null> {
		try {
			const response = await fetch(endpoint, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				credentials: 'include',
				body: JSON.stringify({ discordInviteUrl: next })
			});
			const data = await response.json();
			if (!response.ok) return data.message;
			if (!isDisposed) {
				requests.invalidate();
				inviteUrl.set(data.discordInviteUrl);
			}
			return null;
		} catch {
			return (m) => m.common.networkError;
		}
	}

	/** 開始讀取；連線恢復與連結變更時會重讀 */
	function start(roomSocket: Socket) {
		if (isDisposed) return;
		socket = roomSocket;
		socket.on('connect', load);
		socket.on('discord-link-updated', load);
		socket.on('game-force-ended', clear);
		void load();
	}

	function dispose() {
		isDisposed = true;
		clear();
		socket?.off('connect', load);
		socket?.off('discord-link-updated', load);
		socket?.off('game-force-ended', clear);
	}

	return { inviteUrl, canEdit, start, load, save, dispose };
}
