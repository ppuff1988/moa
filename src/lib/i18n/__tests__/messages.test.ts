import { describe, expect, it } from 'vitest';

import { getMessages } from '..';
import { LOCALES } from '../locale';

/** 展開字典，函式以固定參數執行，取得每一句實際顯示的文字。 */
function flatten(value: unknown, path = ''): [path: string, text: unknown][] {
	if (typeof value === 'function') return [[path, value('1', '1', '1')]];
	if (typeof value === 'object' && value !== null) {
		return Object.entries(value).flatMap(([key, child]) => flatten(child, `${path}/${key}`));
	}
	return [[path, value]];
}

describe.each(LOCALES)('%s 字典', (locale) => {
	const messages = getMessages(locale);

	it('標示自己的語言', () => {
		expect(messages.locale).toBe(locale);
	});

	it('沒有空白或無法顯示的文字', () => {
		const invalid = flatten(messages).filter(
			([, text]) => typeof text !== 'string' || !text.trim() || /undefined|\[object/.test(text)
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
