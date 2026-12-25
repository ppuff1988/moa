import { describe, expect, it } from 'vitest';

import { getMessages } from '..';
import { LOCALES } from '../locale';

/** 展開字典，函式以固定參數執行，取得每一句實際顯示的文字。 */
function flatten(value: unknown, path = ''): [path: string, text: unknown][] {
	if (typeof value === 'function' && path === '/userStats/dateTime') {
		return [[path, value(new Date(2026, 0, 2, 15, 4))]];
	}
	if (typeof value === 'function') return [[path, value('1', '1', '1')]];
	if (typeof value === 'object' && value !== null) {
		return Object.entries(value).flatMap(([key, child]) => flatten(child, `${path}/${key}`));
	}
	return [[path, value]];
}

/** 英文不需要單位的位置，刻意留白。 */
const BLANK_TEXTS = [
	'/discussion/artifactSuffix',
	'/leaderboard/playerUnit',
	'/leaderboard/gameUnit'
];

/** 印章圖樣中的裝飾字，各語言都使用漢字。 */
const SEALS =
	/^\/(oauth\/seal\w+|honors\/.+\/seal|leaderboard\/emptySeal|landing\/(seal|genuineMark|fakeMark))$/;

describe.each(LOCALES)('%s 字典', (locale) => {
	const messages = getMessages(locale);

	it('標示自己的語言', () => {
		expect(messages.locale).toBe(locale);
	});

	it('沒有空白或無法顯示的文字', () => {
		const invalid = flatten(messages).filter(
			([path, text]) =>
				typeof text !== 'string' ||
				(!text.trim() && !(locale === 'en' && BLANK_TEXTS.includes(path))) ||
				/undefined|\[object|Invalid Date/.test(text)
		);
		expect(invalid).toEqual([]);
	});

	it('鍵與繁體中文字典一致', () => {
		const paths = (value: unknown) => flatten(value).map(([path]) => path);
		expect(paths(messages)).toEqual(paths(getMessages('zh-TW')));
	});
});

describe('名稱對照', () => {
	const { names, common, notes, history } = getMessages('zh-CN');

	it('轉換角色、獸首、顏色與陣營', () => {
		expect(names.role('鄭國渠')).toBe('郑国渠');
		expect(names.animal('龍')).toBe('龙');
		expect(names.artifact('馬首')).toBe('马首');
		expect(common.artifactName('雞')).toBe('鸡首');
		expect(common.colorLabel('綠')).toBe('绿色');
		expect(common.colorLabel('未設定')).toBe(common.noColor);
		expect(names.camp('許愿陣營')).toBe('许愿阵营');
		expect(notes.claimSummary('豬', '真')).toBe('猪：真');
		expect(history.details.artifact('龍首')).toBe('宝物：龙首');
	});

	it('不認得的值維持原樣', () => {
		expect(names.role('新角色')).toBe('新角色');
		expect(names.identifiedPlayer('龍哥')).toBe('龍哥');
		expect(names.role('constructor')).toBe('constructor');
	});
});

describe('英文字典', () => {
	const { common, names, game, voting, leaderboard, userStats, history } = getMessages('en');

	it('除了印章裝飾字與括號內的原名，沒有殘留中文', () => {
		const leftovers = flatten(getMessages('en')).filter(
			([path, text]) =>
				!SEALS.test(path) &&
				/[\p{Script=Han}，。；：！？、「」]/u.test(String(text).replaceAll('(古董局中局)', ''))
		);
		expect(leftovers).toEqual([]);
	});

	it('角色使用拼音，獸首、顏色與陣營使用英文', () => {
		expect(names.role('老朝奉')).toBe('Lao Chaofeng');
		expect(names.role('木戶加奈')).toBe('Kido Kana');
		expect(names.artifact('鼠首')).toBe('Rat head');
		expect(common.artifactName('雞')).toBe('Rooster head');
		expect(common.colorLabel('綠')).toBe('Green');
		expect(common.colorLabel('未設定')).toBe(common.noColor);
		expect(game.finished('許愿陣營')).toBe('Game over! Appraisers win!');
		expect(game.alreadyIdentified('Amy', 'good')).toBe('You already checked Amy: Appraisers');
		expect(history.details.artifact('龍首')).toBe('Zodiac head: Dragon head');
		expect(names.role('新角色')).toBe('新角色');
		expect(names.identifiedPlayer('龍哥')).toBe('龍哥');
	});

	it('依數量使用單複數', () => {
		expect(common.playerCount(1)).toBe('1 player');
		expect(common.playerCount(6)).toBe('6 players');
		expect(common.voteUnit(1)).toBe('\u00a0vote');
		expect(common.voteUnit(0)).toBe('\u00a0votes');
		expect(leaderboard.winUnit(2)).toBe('\u00a0wins');
		expect(voting.finalRoundWarning(1)).toContain('1 more chip before');
		expect(userStats.roleAppearances('許愿', 1)).toBe('Played Xu Yuan 1 time');
	});

	it('日期依語言顯示', () => {
		const date = new Date(2026, 0, 2, 15, 4);
		expect(userStats.dateTime(date)).toMatch(/^Jan 2, 2026, 3:04\sPM$/);
		expect(getMessages('zh-TW').userStats.dateTime(date)).toMatch(/^2026\/01\/02\s下午03:04$/);
	});
});
