import { describe, expect, it } from 'vitest';

import { resolveText } from '../display-text';
import { zhCN } from '../messages/zh-CN';
import { zhTW } from '../messages/zh-TW';

describe('resolveText', () => {
	it('從傳入的字典取得文字，切換語言後同一則訊息會跟著更新', () => {
		const message = (messages: typeof zhTW) => messages.auth.passwordMismatch;
		const other = { ...zhTW, auth: { ...zhTW.auth, passwordMismatch: 'Passwords do not match' } };

		expect(resolveText(message, zhTW)).toBe('密碼確認不一致');
		expect(resolveText(message, other)).toBe('Passwords do not match');
	});

	it('伺服器回傳的字串依目前語言顯示', () => {
		expect(resolveText('Email 或密碼錯誤', zhCN)).toBe('邮箱或密码错误');
	});

	it('繁體中文顯示伺服器原文', () => {
		expect(resolveText('Email 或密碼錯誤', zhTW)).toBe('Email 或密碼錯誤');
	});
});
