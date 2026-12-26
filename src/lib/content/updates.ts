import type { Locale } from '$lib/i18n/locale';

export interface UpdateEntry {
	/** 內容上線的版本，不含 v */
	version: string;
	/** 上線日期（台灣時間），格式 YYYY-MM-DD */
	date: string;
	/** 用玩家看得懂的話描述，第一項會顯示在首頁的公告卡片 */
	items: Record<Locale, readonly string[]>;
}

/**
 * 玩家看得到的更新，最新的放最前面。
 * 只寫玩家會注意到的改動，內部調整不列入；新增一筆後，所有人會在首頁再看到一次公告卡片。
 */
export const updates: readonly [UpdateEntry, ...UpdateEntry[]] = [
	{
		version: '1.6.0',
		date: '2026-12-27',
		items: {
			'zh-TW': ['新增更新公告，有新內容時會在首頁提醒你', '語言選單換上新外觀，更清楚也更好點選'],
			'zh-CN': ['新增更新公告，有新内容时会在首页提醒你', '语言菜单换上新外观，更清楚也更好点选'],
			en: [
				'Added this update log, with a note on the home page when there is something new',
				'Redesigned the language menu so it is clearer and easier to tap'
			]
		}
	},
	{
		version: '1.5.0',
		date: '2026-12-27',
		items: {
			'zh-TW': [
				'新增簡體中文與英文，可隨時切換語言，不影響進行中的遊戲',
				'驗證信與重設密碼信會依照你選擇的語言寄出',
				'修正換回合時斷線，重新連線後無法鑑定或使用技能的問題'
			],
			'zh-CN': [
				'新增简体中文与英文，可随时切换语言，不影响进行中的游戏',
				'验证邮件与重置密码邮件会按照你选择的语言发送',
				'修复换回合时断线，重新连接后无法鉴定或使用技能的问题'
			],
			en: [
				'Added Simplified Chinese and English. Switch languages anytime without interrupting your game',
				'Verification and password reset emails now arrive in the language you chose',
				'Fixed being unable to appraise or use skills after reconnecting from a drop between rounds'
			]
		}
	},
	{
		version: '1.4.0',
		date: '2026-09-29',
		items: {
			'zh-TW': [
				'新增私人筆記，可記錄每位玩家的說法，只有自己看得到',
				'新增固定座位，可隨機抽出或依現場座位排列，並顯示討論的發言順序'
			],
			'zh-CN': [
				'新增私人笔记，可记录每位玩家的说法，只有自己看得到',
				'新增固定座位，可随机抽取或按现场座位排列，并显示讨论的发言顺序'
			],
			en: [
				'Added private notes for tracking what each player claims. Only you can see them',
				'Added fixed seating, drawn at random or arranged to match your table, with the speaking order shown during discussion'
			]
		}
	},
	{
		version: '1.3.0',
		date: '2026-09-14',
		items: {
			'zh-TW': ['新增玩家排行榜與各角色排行榜', '改善斷線重連，可回到進行中的遊戲'],
			'zh-CN': ['新增玩家排行榜与各角色排行榜', '改善断线重连，可回到进行中的游戏'],
			en: [
				'Added a player leaderboard and a leaderboard for each role',
				'Improved reconnecting so you can return to a game in progress'
			]
		}
	}
];

export const latestUpdate = updates[0];

/** 記錄玩家看過的最新版本。放在 cookie，伺服器才能在輸出首頁時就決定是否顯示公告。 */
export const SEEN_UPDATE_COOKIE = 'moa_seen_update';

const ONE_YEAR_IN_SECONDS = 60 * 60 * 24 * 365;

export function hasUnseenUpdate(seenVersion: string | undefined): boolean {
	return seenVersion !== latestUpdate.version;
}

export function seenUpdateCookie(secure: boolean): string {
	const attributes = [
		`${SEEN_UPDATE_COOKIE}=${latestUpdate.version}`,
		'path=/',
		`max-age=${ONE_YEAR_IN_SECONDS}`,
		'samesite=lax'
	];
	if (secure) attributes.push('secure');
	return attributes.join('; ');
}

/** 日期沒有時間成分，固定以 UTC 解讀，伺服器與各時區的瀏覽器才會顯示同一天。 */
export function formatUpdateDate(date: string, locale: Locale): string {
	return new Date(`${date}T00:00:00Z`).toLocaleDateString(locale, {
		dateStyle: 'long',
		timeZone: 'UTC'
	});
}
