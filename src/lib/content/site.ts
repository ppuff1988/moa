import { zhTW } from '$lib/i18n/messages/zh-TW';

// 搜尋引擎與分享用的資料固定使用繁中。
/** 搜尋結果與分享預覽顯示的網站名稱；遊戲與頁面標題仍使用「古董局中局」 */
export const SITE_NAME = '古董鑑真局';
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
	// 不列網域：主要名稱沒被採用時，Google 會優先改用列在這裡的網域當網站名稱
	alternateName: ['MOA 古董局中局', '古董局中局非官方APP', 'MOA'],
	url: `${SITE_URL}/`,
	description: HOME_DESCRIPTION,
	inLanguage: 'zh-TW'
};
