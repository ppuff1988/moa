const SNOOZE_KEY = 'moa:update-snoozed-at';
const SNOOZE_MS = 24 * 60 * 60 * 1000;

/** 房間內不提示，避免打斷遊戲；離開房間後再顯示 */
export function shouldShowUpdatePrompt(
	pathname: string,
	snoozedAt: number | null,
	now: number
): boolean {
	if (pathname.startsWith('/room/')) return false;
	return snoozedAt === null || now - snoozedAt >= SNOOZE_MS;
}

export function readSnoozedAt(): number | null {
	try {
		const value = Number(localStorage.getItem(SNOOZE_KEY));
		return Number.isFinite(value) && value > 0 ? value : null;
	} catch {
		return null;
	}
}

export function saveSnoozedAt(now: number): void {
	try {
		localStorage.setItem(SNOOZE_KEY, String(now));
	} catch {
		// 瀏覽器不允許儲存時，只在目前頁面隱藏
	}
}
