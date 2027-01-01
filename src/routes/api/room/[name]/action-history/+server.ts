import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { verifyPlayerInRoom } from '$lib/server/api-helpers';
import { getOwnActionRounds } from '$lib/server/action-history';
import { db } from '$lib/server/db';
import { roles } from '$lib/server/db/schema';
import { eq } from 'drizzle-orm';

// 獲取玩家的所有回合行動歷史
export const GET: RequestHandler = async ({ request, params }) => {
	const verifyResult = await verifyPlayerInRoom(request, params.name!);
	if ('error' in verifyResult) {
		return verifyResult.error;
	}

	const { game, player } = verifyResult;

	try {
		const rounds = await getOwnActionRounds(game.id, player.id);

		// 獲取當前玩家的角色信息（如果有的話）
		let roleInfo = null;
		if (player.roleId) {
			const [role] = await db
				.select({
					name: roles.name,
					camp: roles.camp
				})
				.from(roles)
				.where(eq(roles.id, player.roleId))
				.limit(1);

			roleInfo = role || null;
		}

		return json({
			success: true,
			playerInfo: {
				id: player.id,
				nickname: player.color || '未知',
				role: roleInfo
			},
			rounds,
			currentRound: rounds.find((r) => !r.completedAt)?.roundNumber || null
		});
	} catch (error) {
		console.error('獲取行動歷史錯誤:', error);
		return json(
			{
				success: false,
				error: '無法獲取行動歷史'
			},
			{ status: 500 }
		);
	}
};
