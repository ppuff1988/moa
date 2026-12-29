import { describe, expect, it } from 'vitest';
import { describeAction } from './action-history';

const players = [
	{ playerId: 5, nickname: '老朝奉', color: '橙', colorCode: '#f97316', position: 2 }
];
const describeOne = (type: string, data: Record<string, unknown>) =>
	describeAction({ id: 1, type, data }, players);

describe('describeAction', () => {
	it.each([
		[{ result: true }, 'genuine'],
		[{ result: false }, 'fake'],
		[{ blocked: true, reason: 'player_blocked' }, 'unable']
	])('鑑定獸首 %o 的結果為 %s', (data, claim) => {
		expect(describeOne('identify_artifact', { artifactName: '猴首', ...data })).toEqual({
			type: 'identify_artifact',
			animal: '猴',
			player: undefined,
			outcome: { kind: 'claim', claim }
		});
	});
	it('鑑定玩家顯示陣營，被攻擊時無法鑑定', () => {
		const target = { targetPlayerId: 5, targetPlayerNickname: '老朝奉' };
		expect(describeOne('identify_player', { ...target, camp: 'bad' })).toMatchObject({
			player: { nickname: '老朝奉', colorCode: '#f97316' },
			outcome: { kind: 'camp', camp: 'bad' }
		});
		expect(describeOne('identify_player', { ...target, blocked: true }).outcome).toEqual({
			kind: 'claim',
			claim: 'unable'
		});
	});
	it('攻擊顯示生效的回合，但不透露目標是否永久無法鑑定', () => {
		const view = describeOne('attack_player', {
			targetPlayerId: 5,
			targetPlayerNickname: '老朝奉',
			attackedRound: 2,
			isPermanentBlock: true
		});
		expect(view.outcome).toEqual({ kind: 'effectiveIn', round: 2 });
		expect(JSON.stringify(view)).not.toMatch(/ermanent/);
		expect(describeOne('attack_player', { blockedRound: 3 }).outcome).toEqual({
			kind: 'effectiveIn',
			round: 3
		});
	});
	it('技能分成功與失敗，未知紀錄不猜測結果', () => {
		expect(describeOne('swap_artifacts', {}).outcome).toEqual({ kind: 'done' });
		expect(describeOne('block_artifact', { blocked: true }).outcome).toEqual({ kind: 'failed' });
		expect(describeOne('skip', {}).outcome).toBeUndefined();
	});
});
