import type { HistoryAction, HistoryPlayer } from '$lib/types/action-history';

export type ActionOutcome =
	| { kind: 'claim'; claim: 'genuine' | 'fake' | 'unable' }
	| { kind: 'camp'; camp: 'good' | 'bad' }
	| { kind: 'effectiveIn'; round: number }
	| { kind: 'done' }
	| { kind: 'failed' };

export interface ActionView {
	type: string;
	/** 對象獸首，不含「首」字 */
	animal?: string;
	/** 對象玩家；順序裡找不到時沒有顏色 */
	player?: { nickname: string; colorCode: string | null };
	outcome?: ActionOutcome;
}

function outcomeOf({ type, data }: HistoryAction): ActionOutcome | undefined {
	switch (type) {
		case 'identify_artifact':
			if (data.blocked) return { kind: 'claim', claim: 'unable' };
			return typeof data.result === 'boolean'
				? { kind: 'claim', claim: data.result ? 'genuine' : 'fake' }
				: undefined;
		case 'identify_player':
			if (data.blocked) return { kind: 'claim', claim: 'unable' };
			return data.camp === 'good' || data.camp === 'bad'
				? { kind: 'camp', camp: data.camp }
				: undefined;
		case 'attack_player': {
			if (data.blocked) return { kind: 'failed' };
			// 舊紀錄使用 blockedRound
			const round = Number(data.attackedRound ?? data.blockedRound);
			return round > 0 ? { kind: 'effectiveIn', round } : { kind: 'done' };
		}
		case 'block_artifact':
		case 'swap_artifacts':
		case 'fool_player':
			return { kind: data.blocked ? 'failed' : 'done' };
	}
}

/** 把一筆行動紀錄整理成「做了什麼、對誰、結果如何」 */
export function describeAction(action: HistoryAction, players: HistoryPlayer[]): ActionView {
	const { artifactName, targetPlayerId, targetPlayerNickname } = action.data;
	const target = players.find((player) => player.playerId === targetPlayerId);
	return {
		type: action.type,
		animal: typeof artifactName === 'string' ? artifactName.replace(/首$/, '') : undefined,
		player:
			typeof targetPlayerNickname === 'string'
				? { nickname: targetPlayerNickname, colorCode: target?.colorCode ?? null }
				: undefined,
		outcome: outcomeOf(action)
	};
}
