import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { verifyPlayerInRoom, getCurrentRoundOrError } from '$lib/server/api-helpers';
import { getPublishedOnlineVotingResult, getPublishedVotingResult } from '$lib/server/game-voting';
import { db } from '$lib/server/db';

// 獲取當前回合狀態
export const GET: RequestHandler = async ({ request, params }) => {
	const verifyResult = await verifyPlayerInRoom(request, params.name!);
	if ('error' in verifyResult) {
		return verifyResult.error;
	}

	const { game, player } = verifyResult;

	try {
		// 檢查遊戲是否已結束（正常結束或強制結束）
		if (game.status === 'finished' || game.status === 'terminated') {
			return json({
				success: true,
				phase: game.status === 'finished' ? 'finished' : 'terminated',
				round: 3,
				isHost: player.isHost,
				gameStatus: game.status,
				votingResult: null
			});
		}

		// 檢查遊戲是否尚未開始（waiting 或 selecting 階段）
		if (game.status === 'waiting' || game.status === 'selecting') {
			return json(
				{
					message: '遊戲尚未開始任何一輪'
				},
				{ status: 404 }
			);
		}

		// 獲取當前回合
		const roundResult = await getCurrentRoundOrError(game.id);
		if ('error' in roundResult) {
			return roundResult.error;
		}
		const currentRound = roundResult.round;
		const votingResult =
			currentRound.phase === 'result'
				? game.onlineVotingEnabled
					? await getPublishedOnlineVotingResult(db, game.id, currentRound.round, currentRound.id)
					: await getPublishedVotingResult(db, game.id, currentRound.round)
				: null;

		if (currentRound.phase === 'result' && !votingResult) {
			return json({ message: '投票結果資料不完整' }, { status: 500 });
		}

		return json({
			success: true,
			phase: currentRound.phase,
			round: currentRound.round,
			isHost: player.isHost,
			gameStatus: game.status,
			votingResult
		});
	} catch (error) {
		return json(
			{
				error: error instanceof Error ? error.message : '獲取本輪狀態時發生錯誤'
			},
			{ status: 500 }
		);
	}
};
