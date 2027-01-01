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
		version: '1.11.0',
		date: '2027-01-02',
		items: {
			'zh-TW': [
				'房間大廳新增「邀請朋友」：把連結傳給朋友，對方登入或註冊後就會直接進入房間，不用再輸入房號與密碼',
				'房間裡每個人都能分享連結；房主把玩家移出房間後，舊連結會失效，再按一次「邀請朋友」就有新的',
				'修正房主開始遊戲的同時有人取消鎖定角色，可能讓遊戲無法繼續的問題'
			],
			'zh-CN': [
				'房间大厅新增“邀请朋友”：把链接发给朋友，对方登录或注册后就会直接进入房间，不用再输入房号与密码',
				'房间里每个人都能分享链接；房主把玩家移出房间后，旧链接会失效，再点一次“邀请朋友”就有新的',
				'修复房主开始游戏的同时有人取消锁定角色，可能让游戏无法继续的问题'
			],
			en: [
				'The room lobby now has "Invite friends": send the link, and your friends go straight into the room after logging in or signing up, with no room number or password to enter',
				'Anyone in the room can share the link. If the host removes a player, the old link stops working; tap "Invite friends" again to get a new one',
				'Fixed games that could get stuck when someone unlocked their role just as the host started the game'
			]
		}
	},
	{
		version: '1.10.0',
		date: '2027-01-02',
		items: {
			'zh-TW': [
				'歷史戰績可以回看每一場：點一場對局就能看到分數怎麼來的、每個人的角色，以及自己當時的行動與筆記，以前打完的也可以',
				'對局紀錄不再只有最近五場，可以一直往前看',
				'遊戲結束一小時內，首頁有「回到上一局」可以看結果或再玩一局；之後直接創建或加入新房間，不必先離開舊房間',
				'修正投票時剛好有人重新連線，可能要多等一下或提交失敗的問題'
			],
			'zh-CN': [
				'历史战绩可以回看每一场：点一场对局就能看到分数怎么来的、每个人的角色，以及自己当时的行动与笔记，以前打完的也可以',
				'对局记录不再只有最近五场，可以一直往前看',
				'游戏结束一小时内，首页有“回到上一局”可以看结果或再玩一局；之后直接创建或加入新房间，不必先离开旧房间',
				'修复投票时刚好有人重新连接，可能要多等一下或提交失败的问题'
			],
			en: [
				"Look back at every game: open one in your game history to see how the score added up, everyone's roles, and your own actions and notes. Past games are included",
				'Your game records now go all the way back, not just the last five',
				'For an hour after a game ends, the home page has "Back to last game" for the results or another round. After that you can create or join a room right away without leaving the old one',
				'Fixed votes that could take longer or fail when someone reconnected at the same moment'
			]
		}
	},
	{
		version: '1.9.0',
		date: '2027-01-01',
		items: {
			'zh-TW': [
				'結算後可以「再玩一局」：沿用原本的房號、密碼與設定，同房玩家按一下就能加入，每一局的戰績分開計算',
				'私人筆記重新排版：四個獸首的真品、贗品直接點選，「被攻擊」與「無法鑑定」移到旁邊，不必再選獸首',
				'發言時筆記會自動打開第一位玩家，記好後按「下一位」就能接著記',
				'按獸首對照時，會照行動順序把每個人的說法連成一條線，前後說法一眼看完'
			],
			'zh-CN': [
				'结算后可以“再玩一局”：沿用原来的房号、密码与设置，同房玩家点一下就能加入，每一局的战绩分开计算',
				'私人笔记重新排版：四个兽首的真品、赝品直接点选，“被攻击”与“无法鉴定”移到旁边，不必再选兽首',
				'发言时笔记会自动打开第一位玩家，记好后点“下一位”就能接着记',
				'按兽首对照时，会照行动顺序把每个人的说法连成一条线，前后说法一眼看完'
			],
			en: [
				'Play again after the results: keep the same room number, password, and settings, and everyone in the room can join with one tap. Each game still counts separately in your stats',
				'Private notes have a new layout: tap genuine or fake for any of the four zodiac heads, with "Ambushed" and "Can\'t appraise" on the side so you no longer pick a zodiac head for them',
				'Notes now open the first speaker for you when discussion starts, and one tap takes you to the next player',
				"When comparing by zodiac head, a line now connects everyone's claims in turn order so you can follow them at a glance"
			]
		}
	},
	{
		version: '1.8.2',
		date: '2026-12-31',
		items: {
			'zh-TW': [
				'私人筆記更好點：點玩家那一列就能展開，依行動查看時可以直接標記好人、壞人，再猜角色',
				'每輪開始發言時，筆記會自動回到發言順序，展開後面的玩家也不會被按鈕擋住',
				'公布投票結果時，第二名是真品還是贗品一眼就看得到',
				'鑑定結果統一改稱「真品」與「贗品」',
				'行動歷史的順序改為由上往下，更好讀',
				'修正手機上內容不多，卻還能往下拉出空白的問題'
			],
			'zh-CN': [
				'私人笔记更好点：点玩家那一行就能展开，按行动查看时可以直接标记好人、坏人，再猜角色',
				'每轮开始发言时，笔记会自动回到发言顺序，展开后面的玩家也不会被按钮挡住',
				'公布投票结果时，第二名是真品还是赝品一眼就看得到',
				'鉴定结果统一改称“真品”与“赝品”',
				'行动历史的顺序改为由上往下，更好读',
				'修复手机上内容不多，却还能往下拉出空白的问题'
			],
			en: [
				"Private notes are easier to tap: tap anywhere on a player's row to open it, or mark players good or bad right in the turn order list and then guess their role",
				'Notes return to speaking order at the start of every discussion, and players further down the list are no longer covered by the button when opened',
				'Voting results now make it obvious whether the second-place zodiac head is genuine or fake',
				'In Chinese, appraisal results now use the same terms everywhere',
				'Turn order in the action history now reads from top to bottom',
				'Fixed phone screens scrolling down into empty space when there was little to show'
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
