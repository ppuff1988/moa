import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import {
	SeatingError,
	startAutoAssignedGame,
	startGame,
	startRoleSelection
} from '$lib/server/game';
import { runAllPlayersOnlineTransaction, verifyHostPermission } from '$lib/server/api-helpers';
import { db } from '$lib/server/db';
import { gamePlayers, gameRounds, roles } from '$lib/server/db/schema';
import { getNextRoundStarter } from '$lib/server/game-turn-order';
import { eq, and } from 'drizzle-orm';
import { getSocketIO } from '$lib/server/socket';

export const POST: RequestHandler = async (event) => {
	// 驗證房主權限
	const verifyResult = await verifyHostPermission(event.request, event.params.name);
	if ('error' in verifyResult) {
		return verifyResult.error;
	}

	// 確保有 game 屬性
	if (!('game' in verifyResult)) {
		return json({ message: '驗證失敗' }, { status: 500 });
	}

	const { game } = verifyResult;
	const roomName = event.params.name;

	try {
		// 解析請求體（可選參數 round，用於指定要開始的回合）
		let body;
		try {
			body = await event.request.json();
		} catch {
			body = {};
		}
		const { round: requestedRound } = body;

		// 獲取所有玩家（用於各種檢查）
		const players = await db.select().from(gamePlayers).where(eq(gamePlayers.gameId, game.id));

		// 如果遊戲在等待階段，開始選角
		if (game.status === 'waiting') {
			if (game.autoAssignRolesAndColors) {
				try {
					const result = await startAutoAssignedGame(game.id);
					return json({
						message: '遊戲開始成功',
						status: 'playing',
						gameId: result.gameId,
						roundId: result.roundId,
						round: 1
					});
				} catch (error) {
					return json(
						{ message: error instanceof Error ? error.message : '開始遊戲失敗' },
						{ status: 400 }
					);
				}
			}

			// 開始選角階段（startRoleSelection 會檢查玩家人數）
			try {
				const transition = await runAllPlayersOnlineTransaction(game.id, 'waiting', (transaction) =>
					startRoleSelection(game.id, transaction)
				);
				if ('error' in transition) return transition.error;
				return json(
					{
						message: '遊戲已開始選角階段',
						status: 'selecting',
						roomName: game.roomName
					},
					{ status: 200 }
				);
			} catch (error) {
				return json(
					{
						message: error instanceof Error ? error.message : '開始選角失敗'
					},
					{ status: 400 }
				);
			}
		}

		// 如果遊戲在選角階段，開始第1回合
		if (game.status === 'selecting') {
			// 檢查玩家人數
			if (players.length < 6 || players.length > 8) {
				console.error(`[start-game] 玩家人數不正確: ${players.length} 人`);
				return json(
					{
						message: `玩家人數不正確，目前 ${players.length} 人，需要 6-8 人`
					},
					{ status: 400 }
				);
			}

			// 檢查是否所有玩家都已選擇角色
			const playersWithoutRole = players.filter((p) => !p.roleId);
			if (playersWithoutRole.length > 0) {
				console.error(`[start-game] 還有 ${playersWithoutRole.length} 位玩家未選擇角色`);
				return json(
					{
						message: `還有 ${playersWithoutRole.length} 位玩家未選擇角色`
					},
					{ status: 400 }
				);
			}

			// 檢查是否所有玩家都已選擇顏色
			const playersWithoutColor = players.filter((p) => !p.color);
			if (playersWithoutColor.length > 0) {
				console.error(`[start-game] 還有 ${playersWithoutColor.length} 位玩家未選擇顏色`);
				return json(
					{
						message: `還有 ${playersWithoutColor.length} 位玩家未選擇顏色`
					},
					{ status: 400 }
				);
			}

			// 檢查是否所有玩家都已準備
			const notReadyPlayers = players.filter((p) => !p.isReady);
			if (notReadyPlayers.length > 0) {
				console.error(`[start-game] 還有 ${notReadyPlayers.length} 位玩家未準備完成`);
				return json(
					{
						message: `還有 ${notReadyPlayers.length} 位玩家未準備完成`
					},
					{ status: 400 }
				);
			}

			// 檢查是否有重複的角色
			// 先獲取所有角色信息
			const allRoles = await db.select().from(roles);
			const roleMap = new Map(allRoles.map((r) => [r.id, r.name]));

			// 統計每個角色被選擇的次數
			const roleCount = new Map<number, string>();

			for (const player of players) {
				if (player.roleId) {
					const roleName = roleMap.get(player.roleId) || '未知角色';
					const existing = roleCount.get(player.roleId);
					if (existing) {
						// 如果已經存在，表示重複了
						roleCount.set(player.roleId, roleName);
					} else {
						roleCount.set(player.roleId, roleName);
					}
				}
			}

			// 找出重複的角色
			const duplicateRoles: string[] = [];
			const roleCountMap = new Map<number, number>();

			for (const player of players) {
				if (player.roleId) {
					roleCountMap.set(player.roleId, (roleCountMap.get(player.roleId) || 0) + 1);
				}
			}

			for (const [roleId, count] of roleCountMap.entries()) {
				if (count > 1) {
					const roleName = roleMap.get(roleId) || '未知角色';
					duplicateRoles.push(roleName);
				}
			}

			if (duplicateRoles.length > 0) {
				console.error(`[start-game] 發現重複的角色: ${duplicateRoles.join('、')}`);
				return json(
					{
						message: `發現重複的角色，請重新選擇：${duplicateRoles.join('、')}`,
						duplicateRoles
					},
					{ status: 400 }
				);
			}

			// 開始遊戲（第1回合）
			// startGame 函數內部已經會廣播 game-started 事件，這裡不需要再次廣播
			const transition = await runAllPlayersOnlineTransaction(game.id, 'selecting', (transaction) =>
				startGame(game.id, transaction)
			);
			if ('error' in transition) return transition.error;
			const result = transition.data;

			// Transaction 已提交後才通知客戶端，避免客戶端讀到舊的遊戲狀態。
			const io = getSocketIO();
			if (io) {
				io.to(game.roomName).emit('game-started', {
					gameId: result.gameId,
					roundId: result.roundId,
					roomName: game.roomName
				});
			}

			return json(
				{
					message: '遊戲開始成功',
					gameId: result.gameId,
					roundId: result.roundId,
					round: 1
				},
				{ status: 200 }
			);
		}

		// 如果遊戲正在進行中，開始新回合（第2或第3回合）
		if (game.status === 'playing') {
			const result = await runAllPlayersOnlineTransaction(
				game.id,
				'playing',
				async (transaction) => {
					// 確定要開始的回合數
					let nextRoundNumber: number;

					if (requestedRound) {
						if (requestedRound < 2 || requestedRound > 3) {
							return {
								outcome: 'error' as const,
								response: json({ message: '無效的輪次（只能是 2 或 3）' }, { status: 400 })
							};
						}
						nextRoundNumber = requestedRound;
					} else {
						const existingRounds = await transaction
							.select()
							.from(gameRounds)
							.where(eq(gameRounds.gameId, game.id))
							.orderBy(gameRounds.round);
						const currentRound =
							existingRounds.length > 0 ? existingRounds[existingRounds.length - 1].round : 0;
						nextRoundNumber = currentRound + 1;

						if (nextRoundNumber > 3) {
							return {
								outcome: 'error' as const,
								response: json({ message: '遊戲已完成全部三輪' }, { status: 400 })
							};
						}
					}

					const previousRoundNumber = nextRoundNumber - 1;
					const [previousRound] = await transaction
						.select()
						.from(gameRounds)
						.where(and(eq(gameRounds.gameId, game.id), eq(gameRounds.round, previousRoundNumber)))
						.limit(1)
						.for('update');

					if (!previousRound) {
						return {
							outcome: 'error' as const,
							response: json({ message: `找不到第 ${previousRoundNumber} 輪` }, { status: 404 })
						};
					}

					if (previousRound.phase !== 'result') {
						return {
							outcome: 'error' as const,
							response: json(
								{ message: `第 ${previousRoundNumber} 輪尚未完成投票結果公布` },
								{ status: 409 }
							)
						};
					}

					const [existingRound] = await transaction
						.select()
						.from(gameRounds)
						.where(and(eq(gameRounds.gameId, game.id), eq(gameRounds.round, nextRoundNumber)))
						.limit(1)
						.for('update');

					if (existingRound) {
						return {
							outcome: 'error' as const,
							response: json({ message: `第 ${nextRoundNumber} 輪已經存在` }, { status: 400 })
						};
					}

					const lastPlayerId = getNextRoundStarter(previousRound.actionOrder);
					if (lastPlayerId === null) {
						return {
							outcome: 'error' as const,
							response: json({ message: '上一輪沒有有效的行動順序' }, { status: 400 })
						};
					}

					await transaction
						.update(gameRounds)
						.set({ phase: 'completed', completedAt: new Date() })
						.where(eq(gameRounds.id, previousRound.id));

					const [newRound] = await transaction
						.insert(gameRounds)
						.values({
							gameId: game.id,
							round: nextRoundNumber,
							phase: 'action',
							actionOrder: [lastPlayerId]
						})
						.returning();

					return { outcome: 'success' as const, newRound, nextRoundNumber, lastPlayerId };
				}
			);
			if ('error' in result) return result.error;
			if (result.data.outcome === 'error') return result.data.response;
			const { newRound, nextRoundNumber, lastPlayerId } = result.data;

			// 通過 Socket.IO 通知所有玩家
			try {
				const { getSocketIO } = await import('$lib/server/socket');
				const io = getSocketIO();
				if (io) {
					io.to(roomName).emit('round-started', {
						roundId: newRound.id,
						round: nextRoundNumber,
						firstPlayerId: lastPlayerId,
						previousRoundCompleted: true
					});
				}
			} catch (error) {
				console.error('發送 Socket 事件失敗:', error);
			}

			return json({
				success: true,
				roundId: newRound.id,
				round: nextRoundNumber,
				firstPlayerId: lastPlayerId,
				message: `第 ${nextRoundNumber} 輪已開始`
			});
		}

		// 其他狀態
		return json({ message: `遊戲狀態不正確（當前: ${game.status}）` }, { status: 400 });
	} catch (error) {
		if (error instanceof SeatingError) return json({ message: error.message }, { status: 400 });
		console.error('開始遊戲/回合錯誤:', error);
		return json({ message: error instanceof Error ? error.message : '開始失敗' }, { status: 500 });
	}
};
