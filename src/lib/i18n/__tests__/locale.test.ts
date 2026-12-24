import { describe, expect, it } from 'vitest';

import { DEFAULT_LOCALE, LOCALES, parseLocale } from '../locale';

describe('parseLocale', () => {
	it.each(LOCALES)('接受支援的語言 %s', (locale) => {
		expect(parseLocale(locale)).toBe(locale);
	});

	it.each([undefined, null, '', 'fr', 'zh-tw', 'constructor', '<script>', 1, ['zh-TW']])(
		'不支援的值 %j 使用預設語言',
		(value) => {
			expect(parseLocale(value)).toBe(DEFAULT_LOCALE);
		}
	);
});
