import type {
	IdentificationResult,
	IdentificationResults,
	IdentificationTarget,
	ResultArtifact
} from '$lib/types/final-result';

/** 許愿陣營獲勝所需的分數 */
export const WINNING_SCORE = 6;

/** 每輪入選的兩個獸首，一件真品得 1 分 */
export function scoreRounds(artifacts: ResultArtifact[]) {
	return [1, 2, 3].map((round) => {
		const selected = artifacts
			.filter((item) => item.round === round && (item.voteRank === 1 || item.voteRank === 2))
			.sort((a, b) => (a.voteRank ?? 0) - (b.voteRank ?? 0));
		return { round, selected, points: selected.filter((item) => item.isGenuine).length };
	});
}

/** 許愿陣營在鑑人階段的得分：自己找對得分，對方找錯也得分 */
const rules: Array<{ target: IdentificationTarget; points: number; scoresWhenFound: boolean }> = [
	{ target: 'laoChaoFeng', points: 1, scoresWhenFound: true },
	{ target: 'xuYuan', points: 2, scoresWhenFound: false },
	{ target: 'fangZhen', points: 1, scoresWhenFound: false }
];
export function scoreIdentifications(results: IdentificationResults | null) {
	return rules.flatMap(({ target, points, scoresWhenFound }) => {
		const result: IdentificationResult | null | undefined = results?.[target];
		return result
			? [{ target, result, points: result.success === scoresWhenFound ? points : 0 }]
			: [];
	});
}
