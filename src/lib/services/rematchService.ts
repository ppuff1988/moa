import type { RematchState } from '$lib/types/rematch';

const endpoint = (roomName: string) => `/api/room/${encodeURIComponent(roomName)}/rematch`;

/** 讀取失敗時回傳 null，由下一次輪詢再試 */
export async function fetchRematchState(roomName: string): Promise<RematchState | null> {
	try {
		const response = await fetch(endpoint(roomName), { credentials: 'include' });
		return response.ok ? await response.json() : null;
	} catch {
		return null;
	}
}

export async function joinRematch(
	roomName: string
): Promise<{ ok: true; roomName: string } | { ok: false; message?: string }> {
	try {
		const response = await fetch(endpoint(roomName), { method: 'POST', credentials: 'include' });
		const data = await response.json();
		return response.ok
			? { ok: true, roomName: data.roomName }
			: { ok: false, message: data.message };
	} catch {
		return { ok: false };
	}
}

/**
 * 原房號被新的一局接手後，還沒加入的人會被當成不在房間裡。
 * 找得到剛玩完的那一局就回傳它現在的名稱，讓人繼續看結果。
 */
export async function findArchivedRoom(roomName: string): Promise<string | null> {
	const state = await fetchRematchState(roomName);
	return state && state.roomName !== roomName ? state.roomName : null;
}
