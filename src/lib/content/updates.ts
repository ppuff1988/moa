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
		version: '1.9.0',
		date: '2026-12-30',
		items: {
			'zh-TW': [
				'新增公開房：可以直接從首頁加入其他玩家開的房間，不需要密碼',
				'房主可以附上 Discord 邀請連結，大家在房內一鍵加入語音',
				'公開房的房主可以封鎖玩家；有人離開或離線滿 3 分鐘，也可以提前結束這局'
			],
			'zh-CN': [
				'新增公开房：可以直接从首页加入其他玩家开的房间，不需要密码',
				'房主可以附上 Discord 邀请链接，大家在房内一键加入语音',
				'公开房的房主可以屏蔽玩家；有人离开或离线满 3 分钟，也可以提前结束这局'
			],
			en: [
				'New public rooms: join games opened by other players from the home page, no password needed',
				'Hosts can add a Discord invite link so everyone can join voice from the room',
				'Public room hosts can block players, and can end a game early once someone has been gone for 3 minutes'
			]
		}
	},
	{
		version: '1.8.0',
		date: '2026-12-30',
		items: {
			'zh-TW': [
				'手機畫面更清楚，主要按鈕不用再往下找',
				'私人筆記可以猜每位玩家的角色，好壞人的判斷會自動帶到下一輪，也能用一張表對照所有人的說法',
				'投票時會直接顯示你這一輪的鑑定結果',
				'行動歷史與結算重新設計，可以看到每一分怎麼來的',
				'偷襲與鑑定玩家改為先選人再確認，避免按錯',
				'把房間網址傳給朋友，登入後就能直接輸入密碼加入'
			],
			'zh-CN': [
				'手机画面更清楚，主要按钮不用再往下找',
				'私人笔记可以猜每位玩家的角色，好坏人的判断会自动带到下一轮，也能用一张表对照所有人的说法',
				'投票时会直接显示你这一轮的鉴定结果',
				'行动历史与结算重新设计，可以看到每一分怎么来的',
				'偷袭与鉴定玩家改为先选人再确认，避免按错',
				'把房间网址发给朋友，登录后就能直接输入密码加入'
			],
			en: [
				'Clearer phone screens, with the main button always in reach',
				"Private notes now let you guess each player's role, carry your good or bad reads into the next round, and compare everyone's claims in one table",
				'Your own appraisals for the round are shown while you vote',
				'Redesigned action history and results, showing where every point came from',
				'Ambushing or checking a player now asks you to pick first and then confirm, so you avoid mistaps',
				'Share the room link with friends: after logging in, they only need to enter the password to join'
			]
		}
	},
	{
		version: '1.7.1',
		date: '2026-12-29',
		items: {
			'zh-TW': [
				'加強帳號與房間的保護：密碼連續輸入錯誤太多次時，需要稍後再試',
				'Email 尚未驗證的帳號改用 Google 登入後，原本的密碼會失效；想繼續使用密碼，請用「忘記密碼」重新設定'
			],
			'zh-CN': [
				'加强账号与房间的保护：密码连续输入错误太多次时，需要稍后再试',
				'邮箱尚未验证的账号改用 Google 登录后，原来的密码会失效；想继续使用密码，请用“忘记密码”重新设置'
			],
			en: [
				'Stronger protection for accounts and rooms: after too many wrong passwords, you will need to wait before trying again',
				'If your email is not verified and you sign in with Google, your old password stops working. To keep using a password, set a new one with "Forgot password"'
			]
		}
	},
	{
		version: '1.6.1',
		date: '2026-12-28',
		items: {
			'zh-TW': [
				'修正重新連線或返回房間後，畫面沒有更新到最新狀態的問題',
				'登入時 Email 不再區分大小寫',
				'驗證信暫時無法寄出時會明確提示，先前收到的連結在期限內仍可使用'
			],
			'zh-CN': [
				'修复重新连接或返回房间后，画面没有更新到最新状态的问题',
				'登录时邮箱不再区分大小写',
				'验证邮件暂时无法发送时会明确提示，之前收到的链接在有效期内仍可使用'
			],
			en: [
				'Fixed the screen not catching up to the latest state after reconnecting or returning to a room',
				'Email addresses are no longer case-sensitive when logging in',
				'You are now told when a verification email cannot be sent, and links you already received keep working until they expire'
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
