import type { Locale } from '../locale';
import { enServerMessages } from './en';
import { zhCNServerMessages } from './zh-CN';

export type MessagePattern = [pattern: RegExp, translate: (...values: string[]) => string];

export interface ServerMessages {
	exact: Record<string, string>;
	patterns: MessagePattern[];
}

/** 伺服器一律回傳繁體中文，因此繁中不需要對照。 */
const translations: Record<Exclude<Locale, 'zh-TW'>, ServerMessages> = {
	'zh-CN': zhCNServerMessages,
	en: enServerMessages
};

/** 找不到對照時回傳 undefined，讓測試能分辨「沒有對照」與「譯文和原文相同」。 */
export function findServerMessage(text: string, locale: Locale): string | undefined {
	if (locale === 'zh-TW') return text;

	const { exact, patterns } = translations[locale];
	if (Object.hasOwn(exact, text)) return exact[text];

	for (const [pattern, translate] of patterns) {
		const match = pattern.exec(text);
		if (match) return translate(...match.slice(1));
	}
	return undefined;
}

/** 顯示伺服器訊息前轉成目前語言；沒有對照時顯示原文。判斷邏輯請使用未轉換的原始訊息。 */
export function translateServerMessage(text: string, locale: Locale): string {
	return findServerMessage(text, locale) ?? text;
}
