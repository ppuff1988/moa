import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';

import { zhCN } from '../messages/zh-CN';
import { zhTW } from '../messages/zh-TW';
import I18nConsumer from './I18nConsumer.svelte';
import I18nProvider from './I18nProvider.svelte';

describe('useI18n', () => {
	it('使用 provideLocale 提供的語言', () => {
		const { body } = render(I18nProvider, { props: { locale: 'zh-TW' } });

		expect(body).toContain(`<p>${zhTW.common.siteName}</p>`);
	});

	it('不同語言的渲染結果互不影響', () => {
		const body = (locale: 'zh-TW' | 'zh-CN') => render(I18nProvider, { props: { locale } }).body;

		expect(body('zh-CN')).toContain(zhCN.common.close);
		expect(body('zh-TW')).toContain(zhTW.common.close);
		expect(body('zh-TW')).not.toContain(zhCN.common.close);
	});

	it('沒有提供語言時使用繁體中文，讓元件可以單獨渲染', () => {
		const { body } = render(I18nConsumer);

		expect(body).toContain('<p>古董局中局</p>');
	});
});
