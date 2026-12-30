import { json } from '@sveltejs/kit';

/** 前端需要分開處理的房間錯誤；其餘只看 message。 */
export type RoomErrorCode =
	'ALREADY_IN_ROOM' | 'IN_OTHER_ROOM' | 'ROOM_BLOCKED' | 'END_NOT_ALLOWED' | 'GAME_ENDED';

/** 可以直接顯示給玩家的房間錯誤；在交易內拋出時會一併還原。 */
export class RoomError extends Error {
	constructor(
		message: string,
		readonly status = 400,
		readonly code?: RoomErrorCode
	) {
		super(message);
	}
}

export function roomErrorResponse(error: RoomError): Response {
	return json(
		{ message: error.message, ...(error.code ? { code: error.code } : {}) },
		{ status: error.status }
	);
}

/**
 * 將可顯示的錯誤轉成回應；其他錯誤只記錄原因並回傳 500。
 * Drizzle 的錯誤訊息包含完整查詢參數，可能帶有房間密碼或 Discord 連結，不能直接記錄或回傳。
 */
export function toRoomErrorResponse(error: unknown, action: string, fallback: string): Response {
	if (error instanceof RoomError) return roomErrorResponse(error);
	const { cause } = error as { cause?: unknown };
	const reason = cause instanceof Error ? cause.message : (error as Error)?.name;
	console.error(`[${action}] 未預期的錯誤:`, reason);
	return json({ message: fallback }, { status: 500 });
}
