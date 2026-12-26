import { getContext, setContext } from 'svelte';
import { readable, toStore, type Readable } from 'svelte/store';

import { DEFAULT_LOCALE, type Locale } from './locale';
import { en } from './messages/en';
import { zhCN } from './messages/zh-CN';
import { zhTW, type Messages } from './messages/zh-TW';

const dictionaries: Record<Locale, Messages> = {
	'zh-TW': zhTW,
	'zh-CN': zhCN,
	en
};

/** 直接取得指定語言的字典，供提供語言的根 layout 使用；其他元件使用 `useI18n`。 */
export function getMessages(locale: Locale): Messages {
	return dictionaries[locale];
}

interface I18nContext {
	messages: Readable<Messages>;
	setLocale: (locale: Locale) => void;
}

const I18N_CONTEXT = Symbol('i18n');

/**
 * 在根 layout 提供目前語言。透過 context 傳遞，伺服器上同時進行的請求不會互相影響。
 * 傳入函式而非固定值，語言改變時文字會直接更新，不需要重新整理頁面。
 */
export function provideLocale(
	getLocale: () => Locale,
	setLocale: (locale: Locale) => void = () => {}
): void {
	const context: I18nContext = {
		messages: toStore(() => getMessages(getLocale())),
		setLocale
	};
	setContext(I18N_CONTEXT, context);
}

function getI18nContext(): I18nContext | undefined {
	return getContext<I18nContext | undefined>(I18N_CONTEXT);
}

/**
 * 取得目前語言的字典，須在元件初始化時呼叫：`const t = useI18n();`，再以 `$t.common.close` 讀取。
 * 沒有提供語言時（例如單獨渲染元件的測試）使用預設語言。
 */
export function useI18n(): Readable<Messages> {
	return getI18nContext()?.messages ?? readable(getMessages(DEFAULT_LOCALE));
}

/** 取得切換語言的函式，須在元件初始化時呼叫。目前語言以 `$t.locale` 讀取。 */
export function useSetLocale(): (locale: Locale) => void {
	return getI18nContext()?.setLocale ?? (() => {});
}
