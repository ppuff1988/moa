/**
 * 整理要回傳給行動者本人的行動紀錄。
 * 舊紀錄的 affectedPlayers 含有連帶受影響的許愿，isPermanentBlock 代表目標是姬云浮，回傳會暴露其身分。
 */
export function toOwnActionData(actionData: unknown): Record<string, unknown> {
	const data = { ...(actionData as Record<string, unknown> | null) };
	delete data.affectedPlayers;
	delete data.isPermanentBlock;
	return data;
}
