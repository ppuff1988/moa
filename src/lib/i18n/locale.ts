/** 已完成翻譯、可供使用的語言。新增語言時，`index.ts` 的字典也必須補上。 */
export const LOCALES = ['zh-TW'] as const;

export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = 'zh-TW';

export const LOCALE_COOKIE = 'moa_locale';

/** cookie 可被任意修改，不支援的值一律視為預設語言。 */
export function parseLocale(value: unknown): Locale {
	return LOCALES.find((locale) => locale === value) ?? DEFAULT_LOCALE;
}
