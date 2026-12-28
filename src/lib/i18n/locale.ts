/** 已完成翻譯、可供使用的語言。新增語言時，`index.ts` 的字典也必須補上。 */
export const LOCALES = ['zh-TW', 'zh-CN', 'en'] as const;

export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = 'zh-TW';

/** 每種語言以自己的文字顯示，看不懂目前語言的人也找得到。 */
export const LOCALE_NAMES: Record<Locale, string> = {
	'zh-TW': '繁體中文',
	'zh-CN': '简体中文',
	en: 'English'
};

/** 頁首空間有限時顯示的簡稱。 */
export const LOCALE_SHORT_NAMES: Record<Locale, string> = {
	'zh-TW': '繁',
	'zh-CN': '简',
	en: 'EN'
};

/** Open Graph 使用的語言代碼（語言_地區）。 */
export const OPEN_GRAPH_LOCALES: Record<Locale, string> = {
	'zh-TW': 'zh_TW',
	'zh-CN': 'zh_CN',
	en: 'en_US'
};

export const LOCALE_COOKIE = 'moa_locale';

/** cookie 可被任意修改，不支援的值一律視為預設語言。 */
export function parseLocale(value: unknown): Locale {
	return LOCALES.find((locale) => locale === value) ?? DEFAULT_LOCALE;
}

const ONE_YEAR_IN_SECONDS = 60 * 60 * 24 * 365;

/** 選擇的語言存在 cookie，讓下次開啟與伺服器渲染時沿用。 */
export function localeCookie(locale: Locale, secure: boolean): string {
	const attributes = [
		`${LOCALE_COOKIE}=${locale}`,
		'path=/',
		`max-age=${ONE_YEAR_IN_SECONDS}`,
		'samesite=lax'
	];
	if (secure) attributes.push('secure');
	return attributes.join('; ');
}
