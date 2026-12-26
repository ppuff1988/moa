import { HOME_DESCRIPTION, HOME_TITLE, SITE_URL, SOCIAL_IMAGE } from './site';
import { zhTW } from '$lib/i18n/messages/zh-TW';

// JSON-LD 與畫面使用同一份字典，避免內容更新後標記失真。
const faqItems = Object.entries(zhTW.landing.faq).map(([id, item]) => ({ id, ...item }));

export const homeSchema = {
	'@context': 'https://schema.org',
	'@graph': [
		{
			'@type': 'WebPage',
			'@id': `${SITE_URL}/#webpage`,
			url: `${SITE_URL}/`,
			name: HOME_TITLE,
			description: HOME_DESCRIPTION,
			inLanguage: 'zh-TW',
			isPartOf: { '@id': `${SITE_URL}/#website` },
			mainEntity: { '@id': `${SITE_URL}/#application` },
			hasPart: { '@id': `${SITE_URL}/#faq` },
			primaryImageOfPage: {
				'@type': 'ImageObject',
				url: SOCIAL_IMAGE.url,
				width: SOCIAL_IMAGE.width,
				height: SOCIAL_IMAGE.height,
				caption: SOCIAL_IMAGE.alt
			}
		},
		{
			'@type': 'WebApplication',
			'@id': `${SITE_URL}/#application`,
			name: 'MOA 古董局中局非官方桌遊輔助工具',
			url: `${SITE_URL}/`,
			description: HOME_DESCRIPTION,
			applicationCategory: 'GameApplication',
			operatingSystem: 'Any',
			browserRequirements: '支援 JavaScript 的現代瀏覽器，需網路連線。',
			isAccessibleForFree: true,
			inLanguage: 'zh-TW',
			image: `${SITE_URL}/pwa-icon-512.png`
		},
		{
			'@type': 'FAQPage',
			'@id': `${SITE_URL}/#faq`,
			url: `${SITE_URL}/#faq`,
			name: '古董局中局與 MOA 常見問題',
			inLanguage: 'zh-TW',
			isPartOf: { '@id': `${SITE_URL}/#webpage` },
			mainEntity: faqItems.map((item) => ({
				'@type': 'Question',
				'@id': `${SITE_URL}/#${item.id}`,
				url: `${SITE_URL}/#${item.id}`,
				name: item.question,
				acceptedAnswer: { '@type': 'Answer', text: item.answer }
			}))
		}
	]
};
