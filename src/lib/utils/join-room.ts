import type { DisplayText } from '$lib/i18n/display-text';

type JoinResult = { ok: true } | { ok: false; status: number; message: DisplayText };

/** 加入房間並前往大廳；已經在房內時直接進去。公開房不需要密碼。 */
export async function joinRoom(roomName: string, password = ''): Promise<JoinResult> {
	try {
		const response = await fetch('/api/room/join', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			credentials: 'include',
			body: JSON.stringify({ roomName, password })
		});
		const data = await response.json();
		if (response.ok || data.code === 'ALREADY_IN_ROOM') {
			window.location.href = `/room/${encodeURIComponent(roomName)}/lobby`;
			return { ok: true };
		}
		return {
			ok: false,
			status: response.status,
			message: data.message || ((m) => m.roomForm.joinFailed)
		};
	} catch {
		return { ok: false, status: 0, message: (m) => m.common.networkError };
	}
}
