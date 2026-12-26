import type { Messages } from './messages/zh-TW';
import { translateServerMessage } from './server-messages';

/**
 * 會留在畫面上的文字，例如表單錯誤與頁面標題。
 * 字典文字以函式保存，切換語言後會跟著更新；字串則是伺服器回傳的繁中原文。
 */
export type DisplayText = string | ((messages: Messages) => string);

/** 在顯示前才轉成文字，判斷邏輯請使用原始值。 */
export function resolveText(text: DisplayText, messages: Messages): string {
	return typeof text === 'function'
		? text(messages)
		: translateServerMessage(text, messages.locale);
}
