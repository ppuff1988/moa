import { toOwnActionData } from '$lib/server/action-data';
import { describe, expect, it } from 'vitest';

describe('toOwnActionData', () => {
	it('移除會暴露其他玩家角色的欄位，保留其他內容且不改動原物件', () => {
		const stored = {
			type: 'attack_player',
			targetPlayerId: 1,
			affectedPlayers: [{ id: 2 }],
			isPermanentBlock: true
		};
		expect(toOwnActionData(stored)).toEqual({ type: 'attack_player', targetPlayerId: 1 });
		expect(stored.affectedPlayers).toHaveLength(1);
	});

	it('沒有資料時回傳空物件', () => expect(toOwnActionData(null)).toEqual({}));
});
