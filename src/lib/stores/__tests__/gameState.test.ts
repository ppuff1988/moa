import { get } from 'svelte/store';
import { describe, expect, it } from 'vitest';
import { createGameState } from '../gameState';

describe('gameState voting result separation', () => {
	it('私人鑑定值不會覆蓋公開投票結果', () => {
		const state = createGameState();
		state.beastHeads.set([
			{
				id: 7,
				animal: '牛',
				identifiedIsGenuine: true,
				votes: 3,
				voteRank: 2
			}
		]);
		state.publishedVotingResult.set({
			round: 1,
			firstPlace: { id: 6, animal: '鼠', votes: 5, rank: 1 },
			secondPlace: { id: 7, animal: '牛', votes: 3, rank: 2, isGenuine: false }
		});

		expect(get(state.beastHeads)[0].identifiedIsGenuine).toBe(true);
		expect(get(state.publishedVotingResult)?.secondPlace.isGenuine).toBe(false);
	});

	it('開始新回合時清除私人與公開結果', () => {
		const state = createGameState();
		state.identifiedArtifacts.set([7]);
		state.publishedVotingResult.set({
			round: 1,
			firstPlace: { id: 6, animal: '鼠', votes: 5, rank: 1 },
			secondPlace: { id: 7, animal: '牛', votes: 3, rank: 2, isGenuine: false }
		});

		state.resetForNewRound();

		expect(get(state.identifiedArtifacts)).toEqual([]);
		expect(get(state.publishedVotingResult)).toBeNull();
	});
});

describe('gameState.syncRound', () => {
	function stateAfterUsingSkills() {
		const state = createGameState();
		state.syncRound(2);
		state.usedSkills.set({ checkArtifact: 1, checkPeople: 0, block: 0, attack: 1, swap: 0 });
		state.performedActions.set([{ type: 'attack_player', data: {} }]);
		state.hasLoadedSkills.set(true);
		state.gamePhase.set('assign-next');
		return state;
	}

	it('錯過 round-started 時，發現較新的回合仍會重置技能', () => {
		const state = stateAfterUsingSkills();

		expect(state.syncRound(3)).toBe('advanced');

		expect(get(state.currentRound)).toBe(3);
		expect(get(state.gamePhase)).toBe('identification');
		expect(get(state.usedSkills).checkArtifact).toBe(0);
		expect(get(state.usedSkills).attack).toBe(0);
		expect(get(state.performedActions)).toEqual([]);
		expect(get(state.hasLoadedSkills)).toBe(false);
	});

	it('同回合重複同步與過期回應不會清除已使用的技能', () => {
		const state = stateAfterUsingSkills();

		expect(state.syncRound(2)).toBe('current');
		expect(state.syncRound(1)).toBe('stale');

		expect(get(state.currentRound)).toBe(2);
		expect(get(state.gamePhase)).toBe('assign-next');
		expect(get(state.usedSkills).attack).toBe(1);
	});

	it('首次載入只記錄回合，不視為換回合', () => {
		expect(createGameState().syncRound(3)).toBe('current');
	});
});
