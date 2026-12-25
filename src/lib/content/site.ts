import { zhTW } from '$lib/i18n/messages/zh-TW';

// 搜尋引擎與分享用的資料固定使用繁中。
export const SITE_NAME = '古董局中局';
export const SITE_URL = 'https://moa.sportify.tw';
export const HOME_TITLE = zhTW.home.pageTitle;
export const HOME_DESCRIPTION = zhTW.home.description;
export const SOCIAL_IMAGE = {
	url: `${SITE_URL}/social-home.jpg`,
	width: 1200,
	height: 630,
	alt: 'MOA 古董局中局非官方桌遊輔助工具首頁，展示龍首、虎首與牛首藏品'
};

export const websiteSchema = {
	'@context': 'https://schema.org',
	'@type': 'WebSite',
	'@id': `${SITE_URL}/#website`,
	name: SITE_NAME,
	alternateName: ['MOA', '古董局中局非官方APP', 'moa.sportify.tw'],
	url: `${SITE_URL}/`,
	description: HOME_DESCRIPTION,
	inLanguage: 'zh-TW'
};
