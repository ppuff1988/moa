import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';

import FinalResultPanel from './FinalResultPanel.svelte';

describe('FinalResultPanel ', () => {
	it('先說誰贏，再逐項列出得分與所有角色', () => {
		const { body } = render(FinalResultPanel, {
			props: {
				selfId: 1,
				winner: '許愿陣營',
				xuYuanScore: 7,
				allArtifacts: [
					{ id: 1, round: 1, voteRank: 1, isGenuine: false, animal: '猴' },
					{ id: 2, round: 1, voteRank: 2, isGenuine: true, animal: '狗' }
				],
				players: [
					{
						id: 1,
						nickname: '許愿玩家',
						roleName: '許愿',
						camp: 'good',
						colorCode: '#EF4444'
					},
					{
						id: 2,
						nickname: '老朝奉玩家',
						roleName: '老朝奉',
						camp: 'bad',
						colorCode: '#1F2937'
					}
				],
				identificationResults: {
					laoChaoFeng: {
						success: false,
						targetName: '藥不然',
						actualName: '木戶加奈',
						votes: 2,
						required: 3,
						voteDetails: [
							{
								voterName: '許愿玩家',
								voterRole: '許愿',
								votedFor: '藥不然',
								votedForRole: '木戶加奈',
								voterColorCode: '#EF4444',
								votedColorCode: '#1F2937'
							}
						]
					}
				}
			} as never
		});

		const text = body
			.replace(/<[^>]+>/g, ' ')
			.replace(/\s+/g, ' ')
			.trim();
		expect(text).toContain('你的陣營贏了 許愿陣營 獲勝 許愿陣營得分 7 達到 6 分即獲勝');
		expect(text).toContain('第 1 輪 猴 贗品 狗 真品 +1');
		expect(text).toContain(
			'許愿陣營沒找出老朝奉 最多人選藥不然：2 票，需要 3 票 正確是木戶加奈 +0'
		);
		expect(text).toContain('許愿 許愿玩家（你）');
		expect(text).toContain('老朝奉 老朝奉玩家');
		expect(body).toContain('/zodiac/zodiac_09.png');
	});
});
