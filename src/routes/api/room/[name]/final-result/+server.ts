import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { verifyPlayerInRoom } from '$lib/server/api-helpers';
import { getFinalResult } from '$lib/server/game-final-result';

// 獲取遊戲最終結果
export const GET: RequestHandler = async ({ request, params }) => {
	const verifyResult = await verifyPlayerInRoom(request, params.name!);
	if ('error' in verifyResult) {
		return verifyResult.error;
	}

	const { game } = verifyResult;

	// 提前終止沒有正式結算：不判勝負、不給分數，也不公開角色與獸首。
	if (game.status === 'terminated') {
		return json({
			success: false,
			status: 'terminated',
			winner: null,
			xuYuanScore: null,
			needIdentification: false,
			allArtifacts: [],
			players: [],
			identificationResults: null
		});
	}

	// 檢查遊戲是否已結束
	if (game.status !== 'finished') {
		return json({ message: '遊戲尚未結束' }, { status: 400 });
	}

	try {
		return json({ success: true, status: 'finished', ...(await getFinalResult(game)) });
	} catch (error) {
		console.error('獲取最終結果錯誤:', error);
		return json({ message: '獲取最終結果失敗' }, { status: 500 });
	}
};
