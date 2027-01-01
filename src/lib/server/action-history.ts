import { and, asc, eq } from 'drizzle-orm';
import { toOwnActionData } from './action-data';
import { db } from './db';
import {
	artifactVoteAllocations,
	gameActions,
	gameArtifacts,
	gamePlayers,
	gameRounds,
	gameVoteSubmissions,
	user
} from './db/schema';
import { buildRoundPlayerOrder } from './game-turn-order';
import { buildRoundVotingHistory } from './game-voting';

/** 一位玩家自己的每輪行動，加上公開的行動順序與投票結果；不含其他人的行動內容。 */
export async function getOwnActionRounds(gameId: string, playerId: number) {
	// 獲取玩家的 attackedRounds 資訊
	const [playerData] = await db
		.select({
			attackedRounds: gamePlayers.attackedRounds
		})
		.from(gamePlayers)
		.where(eq(gamePlayers.id, playerId))
		.limit(1);

	const attackedRounds = (playerData?.attackedRounds as number[]) || [];

	// 獲取遊戲的所有回合，按回合數排序
	const rounds = await db
		.select({
			id: gameRounds.id,
			round: gameRounds.round,
			phase: gameRounds.phase,
			actionOrder: gameRounds.actionOrder,
			startedAt: gameRounds.startedAt,
			completedAt: gameRounds.completedAt
		})
		.from(gameRounds)
		.where(eq(gameRounds.gameId, gameId))
		.orderBy(asc(gameRounds.round));

	const roomPlayers = await db
		.select({
			id: gamePlayers.id,
			nickname: user.nickname,
			color: gamePlayers.color,
			colorCode: gamePlayers.colorCode
		})
		.from(gamePlayers)
		.innerJoin(user, eq(gamePlayers.userId, user.id))
		.where(eq(gamePlayers.gameId, gameId));

	const artifacts = await db
		.select({
			id: gameArtifacts.id,
			round: gameArtifacts.round,
			animal: gameArtifacts.animal,
			votes: gameArtifacts.votes,
			voteRank: gameArtifacts.voteRank,
			isGenuine: gameArtifacts.isGenuine
		})
		.from(gameArtifacts)
		.where(eq(gameArtifacts.gameId, gameId));

	const voteAllocations = await db
		.select({
			roundId: gameVoteSubmissions.roundId,
			artifactId: artifactVoteAllocations.artifactId,
			playerId: gamePlayers.id,
			nickname: user.nickname,
			color: gamePlayers.color,
			colorCode: gamePlayers.colorCode,
			chips: artifactVoteAllocations.chipCount
		})
		.from(artifactVoteAllocations)
		.innerJoin(
			gameVoteSubmissions,
			eq(artifactVoteAllocations.submissionId, gameVoteSubmissions.id)
		)
		.innerJoin(gamePlayers, eq(gameVoteSubmissions.playerId, gamePlayers.id))
		.innerJoin(user, eq(gamePlayers.userId, user.id))
		.where(eq(gameVoteSubmissions.gameId, gameId));

	// 為每個回合獲取該玩家的行動記錄
	return Promise.all(
		rounds.map(async (round) => {
			// 獲取該玩家在此回合的所有行動
			const actions = await db
				.select({
					id: gameActions.id,
					ordering: gameActions.ordering,
					actionData: gameActions.actionData,
					timestamp: gameActions.timestamp
				})
				.from(gameActions)
				.where(
					and(
						eq(gameActions.gameId, gameId),
						eq(gameActions.roundId, round.id),
						eq(gameActions.playerId, playerId)
					)
				)
				.orderBy(asc(gameActions.ordering));

			// 解析行動數據
			const parsedActions = actions.map((action) => {
				const data = toOwnActionData(action.actionData);
				return {
					id: action.id,
					ordering: action.ordering,
					type: (data.type as string) || 'unknown',
					data,
					timestamp: action.timestamp
				};
			});

			// 獲取該回合的行動順序（所有玩家）
			const actionOrder = (round.actionOrder as number[]) || [];
			const myOrderIndex = actionOrder.indexOf(playerId);
			const playerOrder = buildRoundPlayerOrder(actionOrder, roomPlayers);
			const votingResult = buildRoundVotingHistory(
				round.round,
				artifacts.filter((artifact) => artifact.round === round.round),
				voteAllocations.filter((allocation) => allocation.roundId === round.id)
			);

			// actionOrder 是倒序的（最新行動的在前面），需要轉換為正序
			// 例如：8人遊戲，第1個行動的玩家在 index 7，應該顯示為第 1 位
			// 計算公式：正序位置 = 總人數 - 倒序索引
			const myActualOrder = myOrderIndex >= 0 ? actionOrder.length - myOrderIndex : null;

			// 檢查該回合是否被攻擊
			const isAttacked = attackedRounds.includes(round.round);

			return {
				roundNumber: round.round,
				phase: round.phase,
				startedAt: round.startedAt,
				completedAt: round.completedAt,
				myOrderIndex: myActualOrder, // 使用正確的正序位置
				totalPlayers: actionOrder.length,
				playerOrder,
				votingResult,
				actions: parsedActions,
				isCompleted: round.completedAt !== null,
				isAttacked: isAttacked // 新增：是否在此輪被攻擊
			};
		})
	);
}
