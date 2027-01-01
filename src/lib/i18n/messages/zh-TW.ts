import type { Locale } from '../locale';

/** 緊接在數字之後的單位。中文沒有單複數，因此忽略數量；其他語言可依數量變化。 */
const unit =
	(text: string): ((count: number) => string) =>
	() =>
		text;

/**
 * 繁體中文字典，也是其他語言的型別基準。
 * 含變數的文字使用函式，參數型別同樣會約束其他語言。
 */
export const zhTW = {
	locale: 'zh-TW' as Locale,
	/** 資料庫與 API 原始值的顯示名稱；原始值就是繁體中文，直接顯示。 */
	names: {
		role: (role: string) => role,
		animal: (animal: string) => animal,
		/** 伺服器的獸首名稱，例如「鼠首」 */
		artifact: (artifact: string) => artifact,
		color: (color: string) => color,
		camp: (camp: string) => camp,
		gameResult: (result: string) => result,
		/** 鑑人結果的玩家暱稱；沒有對象時伺服器回傳「無」或「未知」 */
		identifiedPlayer: (nickname: string) => nickname
	},
	language: {
		label: '語言',
		current: (name: string) => `語言：${name}`
	},
	common: {
		siteName: '古董局中局',
		/** 頁首等空間有限的位置 */
		shortName: '古董局中局',
		close: '關閉',
		confirm: '確認',
		cancel: '取消',
		processing: '處理中...',
		loading: '載入中...',
		networkError: '網路錯誤，請稍後再試',
		player: '玩家',
		backToHome: '返回首頁',
		avatarAlt: (nickname: string) => `${nickname}的頭像`,
		colorLabel: (color: string) => `${color}色`,
		artifact: '獸首',
		artifactName: (animal: string) => `${animal}首`,
		artifactStatue: (artifact: string) => `${artifact}雕像`,
		genuine: '真品',
		fake: '贗品',
		camps: { good: '許愿陣營', bad: '老朝奉陣營' },
		noColor: '未設定色',
		round: (round: number) => `第 ${round} 輪`,
		rank: (rank: number) => `第 ${rank} 名`,
		playerCount: (count: number) => `${count} 位玩家`,
		votes: (votes: number) => `${votes} 票`,
		voteUnit: unit('票'),
		chips: (chips: number) => `${chips} 枚`,
		notSelected: '未入選'
	},
	errorPage: {
		notFoundTitle: '迷失古董局',
		notFoundSubtitle: '您尋找的寶物似乎已遺失在歷史長河中',
		forbiddenTitle: '此路不通',
		forbiddenSubtitle: '您沒有權限進入此處',
		serverErrorTitle: '局中局亂了',
		serverErrorSubtitle: '伺服器遇到了一些問題，請稍後再試',
		defaultTitle: '出現問題',
		defaultSubtitle: '遇到了一些技術問題',
		goHome: '返回首頁',
		goHomeSubtitle: '回到古董局中局的起點',
		footer: '傳承千年智慧，品鑑古董真偽'
	},
	passwordInput: {
		label: '密碼',
		placeholder: '請輸入密碼',
		show: '顯示密碼',
		hide: '隱藏密碼'
	},
	auth: {
		backNavigation: '返回網站',
		backToHome: '返回首頁',
		login: '登入',
		register: '註冊',
		loggingIn: '登入中...',
		registering: '註冊中...',
		loginWithGoogle: '使用 Google 帳號登入',
		registerWithGoogle: '使用 Google 帳號註冊',
		or: '或',
		nickname: '暱稱',
		nicknamePlaceholder: '請輸入暱稱',
		email: 'Email',
		emailPlaceholder: '請輸入Email',
		password: '密碼',
		passwordPlaceholder: '請輸入密碼',
		newAccountPasswordPlaceholder: '請輸入密碼（至少 6 個字元）',
		confirmPassword: '確認密碼',
		confirmPasswordPlaceholder: '請再次輸入密碼以確認',
		agreeToTermsPrefix: '我已閱讀並同意',
		termsLink: '使用者條款',
		forgotPasswordLink: '忘記密碼？',
		toRegister: '還沒有帳號？點此註冊',
		toLogin: '已有帳號？點此登入',
		backToLogin: '返回登入',
		termsRequired: '請閱讀並同意使用者條款',
		passwordMismatch: '密碼確認不一致',
		nicknameTooShort: '暱稱至少需要 2 個字元',
		registeredCheckEmail: '註冊成功！請檢查您的信箱以驗證 Email 地址',
		loginFailed: '登入失敗，請檢查輸入資料',
		registerFailed: '註冊失敗，請檢查輸入資料',
		networkError: '網路錯誤，請稍後再試'
	},
	forgotPassword: {
		heading: '忘記密碼',
		description: '輸入您的 Email，我們將發送密碼重置連結給您',
		emailPlaceholder: '請輸入您的 Email',
		emailRequired: '請輸入 Email',
		submit: '發送重置連結',
		submitting: '發送中...',
		failed: '發送失敗，請稍後再試',
		toRegister: '註冊新帳號'
	},
	resetPassword: {
		heading: '重置密碼',
		validating: '正在驗證重置連結...',
		invalidLink: '無效的重置連結',
		missingToken: '缺少重置 token',
		requestAgain: '重新申請重置連結',
		description: '請輸入您的新密碼',
		newPassword: '新密碼',
		newPasswordPlaceholder: '請輸入新密碼（至少 6 個字元）',
		confirmNewPassword: '確認新密碼',
		confirmNewPasswordPlaceholder: '請再次輸入新密碼',
		passwordRequired: '請輸入新密碼',
		passwordTooShort: '密碼長度至少需要 6 個字元',
		submit: '重置密碼',
		submitting: '重置中...',
		succeeded: '重置成功',
		failed: '重置失敗，請稍後再試',
		redirecting: '3 秒後將自動跳轉到登入頁面...'
	},
	oauth: {
		sealGenuine: '真',
		sealFake: '贗',
		sealVerifying: '驗',
		errorHeading: 'OAuth 驗證失敗',
		sessionExpired: '您的登入 session 已過期或無效',
		possibleReasons: '可能的原因',
		reasonWaitedTooLong: '這可能是因為您在 OAuth 流程中等待太久（超過10分鐘）',
		reasonRepeatedClick: '或是您重複點擊了登入按鈕',
		reasonRefreshed: '或是您刷新了此頁面',
		retry: '重新登入',
		redirectCountdown: (seconds: number) => `${seconds} 秒後自動跳轉`,
		processingHeading: '登入處理中',
		processingDescription: '正在完成登入程序，請稍候...',
		successHeading: '登入成功',
		successDescription: '即將為您跳轉到首頁...',
		failedHeading: '登入失敗',
		verificationFailed: '登入驗證失敗，請重新嘗試',
		unexpectedError: '發生錯誤，請重新登入',
		backToLoginPage: '返回登入頁面'
	},
	authPageMeta: {
		login: {
			title: '登入｜古董局中局',
			description: '登入古董局中局非官方APP，與好友一起體驗策略與推理的樂趣。'
		},
		register: {
			title: '註冊｜古董局中局',
			description: '註冊古董局中局非官方APP帳號，免費使用線上桌遊輔助工具。'
		},
		forgotPassword: {
			title: '忘記密碼｜古董局中局',
			description: '申請重設古董局中局非官方APP的登入密碼。'
		},
		resetPassword: {
			title: '重設密碼｜古董局中局',
			description: '設定新的古董局中局非官方APP登入密碼。'
		},
		oauthSuccess: {
			title: '登入成功｜古董局中局',
			description: '古董局中局非官方APP第三方帳號登入成功。'
		},
		oauthError: {
			title: '登入失敗｜古董局中局',
			description: '古董局中局非官方APP第三方帳號登入失敗。'
		},
		verification: {
			title: '帳號驗證｜古董局中局',
			description: '古董局中局非官方APP帳號驗證。'
		}
	},
	roomForm: {
		create: '創建房間',
		creating: '創建中...',
		createFailed: '創建房間失敗',
		join: '加入房間',
		joining: '加入中...',
		joinFailed: '加入房間失敗',
		password: '房間密碼',
		passwordPlaceholder: '請輸入房間密碼',
		passwordRequired: '請輸入房間密碼',
		passwordTooShort: '房間密碼至少需要 3 個字元',
		roomName: '房號',
		roomNamePlaceholder: '朋友給的 6 位數字',
		roomNameRequired: '請輸入房號',
		newPasswordPlaceholder: '至少 3 個字元',
		roles: '角色與顏色',
		chooseRoles: '自行選擇',
		chooseRolesDescription: '每位玩家自己選，適合現場先抽牌。',
		autoAssign: '自動分派',
		autoAssignDescription: '開始遊戲時由系統隨機分派。',
		seating: '座位',
		randomSeating: '隨機座位',
		randomSeatingDescription: '開始遊戲時隨機安排，適合線上玩。',
		manualSeating: '依現場座位',
		manualSeatingDescription: '房主先照現場座位排好，再開始遊戲。',
		voting: '投票',
		offlineVoting: '現場投票',
		offlineVotingDescription: '大家在現場投完，由房主輸入票數。',
		onlineVoting: '線上投票',
		onlineVotingDescription: '每位玩家用自己的手機投票，全部送出才公布。',
		type: '房間類型',
		privateRoom: '私人房',
		privateRoomDescription: '用房號和密碼加入，不會出現在首頁。',
		publicRoom: '公開房',
		publicRoomDescription: '會出現在首頁並顯示你的暱稱，任何登入的玩家都能直接加入。',
		publicRoomFixed: '公開房固定自動分派、線上投票、隨機座位。',
		publicRoomNoPassword: '公開房不用填'
	},
	roomHeader: {
		room: '房間',
		yourIdentity: '你的身分',
		you: '你',
		role: (roleName: string) => `角色 · ${roleName}`,
		yourChipColor: (color: string) => `你的籌碼顏色：${color}`,
		sameTeam: '同隊',
		teammateIdentity: '隊友身分',
		teammate: '隊友',
		teammateChipColor: (color: string) => `隊友籌碼顏色：${color}`,
		playerCount: '玩家數',
		autoAssign: '自動分派',
		autoAssignTitle: '角色與顏色會在遊戲開始時隨機分派',
		onlineVoting: '線上投票',
		onlineVotingTitle: '所有玩家將自行提交投票籌碼',
		viewHistory: '查看行動歷史',
		startGame: '開始遊戲',
		selectRoles: '選擇角色',
		publicRoom: '公開房',
		voice: '語音',
		addVoice: '加上語音'
	},
	discord: {
		label: 'Discord 邀請連結',
		labelOptional: 'Discord 邀請連結（選填）',
		invalid: '請貼 Discord 邀請連結，例如 https://discord.gg/xxxx',
		privacyHint: '只有房內玩家看得到。邀請預設 7 天過期，實際期限看 Discord 設定，可在房內更換。',
		filledHint:
			'已帶入上次的連結，只有房內玩家看得到。邀請預設 7 天過期，實際期限看 Discord 設定，可在房內更換。',
		heading: 'Discord 語音',
		ownership: '這是房主自己的 Discord，不是本站的。',
		join: '加入 Discord 語音',
		copy: '複製連結',
		copied: '已複製連結',
		copyFailed: '無法自動複製，請手動複製：',
		change: '更換連結',
		add: '加上 Discord 連結',
		changeTitle: '更換 Discord 連結',
		publicHint: '公開房必須保留一個邀請連結。儲存後將同步更新房內連結，下次建房也會自動帶入。',
		privateHint: '私人房可隨時清除連結。儲存後將同步更新房內連結，下次建房也會自動帶入。',
		revokeHint: '要停用舊連結，請到 Discord 的邀請設定刪除。',
		save: '儲存連結',
		saving: '儲存中...',
		askHost: '若邀請已失效，請房主更換連結。'
	},
	publicRooms: {
		heading: '公開房',
		refreshRate: '每 5 秒更新',
		host: '房主',
		join: '加入',
		joinRoom: (roomName: string) => `加入房間 ${roomName}`,
		empty: '目前沒有公開房，開一間等人吧。',
		loadFailed: '無法載入公開房，請稍後再試。',
		reload: '重新載入',
		joinFailed: (roomName: string, reason: string) => `${roomName} ${reason}，已更新列表。`,
		gameEnded: '本局已結束，不計勝場。'
	},
	blockList: {
		heading: '本房封鎖名單',
		unblock: '解除封鎖',
		unblockPlayer: (nickname: string) => `解除封鎖 ${nickname}`,
		scope: '只影響這間房。解除後，玩家須自行重新加入。',
		unblocked: (nickname: string) => `已解除對「${nickname}」的封鎖。`,
		empty: '目前沒有封鎖任何玩家。',
		canRejoin: '對方可在房間仍有空位且尚未選角或開局時重新加入。',
		loadFailed: '讀取封鎖名單失敗',
		unblockFailed: '解除封鎖失敗'
	},
	endGame: {
		action: '結束這局',
		confirmTitle: '確定結束這局？',
		confirmMessage: '有玩家離房或離線已滿 3 分鐘。結束後所有人都無法返回本局，本局不計勝場。',
		keepWaiting: '繼續等候',
		failed: '結束這局失敗，請稍後再試'
	},
	leaveRoom: {
		leave: '離開房間',
		confirmTitle: '確認離開房間',
		confirmMessage: '確定要離開房間嗎？',
		confirm: '確認離開',
		failed: '離開房間失敗',
		error: '離開房間時發生錯誤'
	},
	lobby: {
		pageTitle: (roomName: string) => `遊戲大廳 - ${roomName} - 古董局中局非官方APP`,
		pageDescription: (roomName: string) => `在房間 ${roomName} 的遊戲大廳等待其他玩家加入`,
		loadingRoom: '載入房間中...',
		confirmSeatsFirst: '請先確認並儲存下方的座位安排',
		waitingForHost: '等待房主開始遊戲',
		onlineVotingNotice: '本房間採線上投票',
		onlineVotingRules: '每輪每人獲得 2 枚籌碼，未使用可累積；第三輪必須全部投出。',
		players: (count: number) => `房間玩家 (${count})`,
		authFailed: '認證失敗，請重新登入',
		notInRoom: '您不在此房間中',
		roomNotFound: '房間不存在',
		loadFailed: '載入房間失敗，請重試',
		playerJoined: (nickname: string) => `${nickname} 加入了房間`,
		playerLeft: (nickname: string) => `${nickname} 離開了房間`,
		youWereKicked: '您已被房主踢出房間',
		playerKicked: (nickname: string) => `${nickname} 被踢出房間`,
		gameStarting: '遊戲即將開始！',
		selectionStarted: '選角階段已開始',
		forceEnded: '由於人數不足，遊戲已強制結束',
		roomClosed: '房間已關閉',
		unknownError: '發生錯誤',
		leftRoom: '已離開房間',
		startSelectionFailed: '開始選角失敗',
		startGameFailed: '開始遊戲失敗',
		updateReadyFailed: '更新準備狀態失敗',
		kickSucceeded: '已踢出玩家',
		kickFailed: '踢出玩家失敗',
		kickConfirm: (nickname: string) =>
			`確定要將「${nickname}」移出房間嗎？對方要重新輸入房號與密碼才能回來。`,
		kickConfirmButton: '移出房間',
		removedCanRejoin: '你被移出房間，可以再加入。',
		removedAndBlocked: '你已被房主封鎖，無法加入這個房間。',
		publicKickConfirm: (nickname: string) =>
			`確定要將「${nickname}」移出房間嗎？房間還在等人且有空位時，對方可再加入。`,
		blockConfirm: (nickname: string) =>
			`確定要移出並封鎖「${nickname}」嗎？解除封鎖前，對方無法再加入這間房。`,
		blockConfirmButton: '移出並封鎖',
		blockToo: '同時封鎖此玩家',
		blockScope: '僅限本房，房主可解除封鎖。移出玩家不會移除 Discord 成員。'
	},
	lobbyStep: {
		needPlayers: (count: number) => `還需 ${count} 人才能開始`,
		pressReady: (ready: number, total: number) => `請按「準備好了」（${ready}/${total} 已準備）`,
		waitReady: (ready: number, total: number) => `等待其他玩家（${ready}/${total} 已準備）`,
		canStart: '大家都準備好了，可以開始遊戲',
		waitHostSelect: '等待房主開始選角',
		canSelect: '人數足夠了，可以開始選角',
		chooseRole: (ready: number, total: number) => `請選擇角色與顏色（${ready}/${total} 已鎖定）`,
		canLock: (ready: number, total: number) => `可以按「鎖定」了（${ready}/${total} 已鎖定）`,
		goToSeats: '前往座位安排',
		waitSelection: (ready: number, total: number) => `等待其他玩家（${ready}/${total} 已鎖定）`
	},
	lobbyPick: {
		heading: '選擇角色與顏色',
		yourChoice: '你的選擇',
		retry: '重新載入'
	},
	seating: {
		heading: '座位安排',
		randomDescription: '隨機座位・開局時抽出一圈座位，三輪固定。',
		manualDescription: '依現場座位・從房主開始，依左手邊的方向排一圈，最後回到第一位。',
		moveForward: (nickname: string) => `將${nickname}往前移`,
		moveBackward: (nickname: string) => `將${nickname}往後移`,
		saving: '儲存中…',
		confirmSeats: '確認現場座位',
		unsavedChanges: '有尚未儲存的調整',
		circle: (nicknames: string) => `${nicknames} → 回到第一位`,
		waitingForHost: '等待房主依現場位置確認座位。',
		yourLeft: '你的左邊：',
		yourRight: '你的右邊：',
		rosterChanged: '玩家名單已變動，請重新確認座位',
		loadFailed: '座位載入失敗',
		saved: '座位已儲存，請大家核對左右鄰居',
		saveFailed: '儲存失敗'
	},
	playerCard: {
		locked: '已鎖定',
		choosing: '選擇中',
		kick: '踢出玩家',
		host: '房主',
		ready: '已準備',
		notReady: '未準備',
		chooseRole: '角色選擇',
		chooseColor: '顏色選擇',
		cancelReady: '取消準備',
		getReady: '準備好了',
		lock: '鎖定',
		unlock: '取消鎖定',
		loadRolesFailed: '獲取角色列表失敗',
		unlockFailed: '取消鎖定失敗',
		lockFailed: '鎖定失敗'
	},
	actionPhase: {
		identificationTitle: '階段一：鑑定獸首',
		skillTitle: '階段二：使用技能',
		assignTitle: '階段三：指派玩家',
		identificationStep: '鑑定',
		skillStep: '技能',
		assignStep: '指派',
		currentPlayer: '目前玩家',
		waiting: '等待中...',
		collapseOrder: '收起順序',
		expandOrder: '展開順序',
		actionOrder: '行動順序'
	},
	assignPhase: {
		loadingPlayers: '載入玩家列表中...',
		allActed: '所有玩家已完成行動',
		roundActionsFinished: '本輪行動階段結束，準備進入討論',
		enterDiscussion: '進入討論階段',
		heading: '指派下一位行動者',
		description: (count: number) => `選擇尚未行動的玩家 · 還有 ${count} 位玩家待指派`
	},
	blockedAction: {
		title: '你被攻擊了',
		description: '這一輪的鑑定與技能都會失敗。請照常操作，再指派下一位，別讓旁人看出來。',
		acknowledge: '我知道了',
		identify: '你被攻擊，本輪鑑定會失敗，請照常點選獸首，再指派下一位',
		skill: '你被攻擊，本輪技能會失敗，請照常操作，再指派下一位'
	},
	skill: {
		completed: '已完成',
		available: '可使用',
		usedThisRound: '本輪技能已使用',
		good: '好人',
		bad: '壞人',
		identifyPlayer: '鑑定玩家',
		identifyPlayerDescription: '查看一位玩家的陣營身份',
		chooseTarget: '選擇目標玩家',
		identifyResults: '鑑定結果',
		block: '封鎖獸首',
		blockDescription: '阻止其他玩家獲取特定獸首',
		chooseArtifactToBlock: '選擇要封鎖的獸首',
		blockHint: '請點擊上方的獸首圖示進行選擇',
		confirmBlock: (artifact: string) => `確認封鎖${artifact}`,
		selectArtifactFirst: '請先選擇獸首',
		attack: '偷襲玩家',
		attackDescription: '目標有一輪無法鑑定或使用技能：尚未行動者本輪生效，已行動者下一輪生效',
		confirmIdentifyPlayer: '確認鑑定',
		confirmAttack: '確認偷襲',
		selectPlayerFirst: '請先選擇玩家',
		chooseAttackTarget: '選擇偷襲目標',
		swap: '交換真偽',
		swapDescription: '交換兩個獸首的真偽屬性',
		swapHint: '點擊按鈕交換兩個隨機獸首的真偽屬性',
		performSwap: '執行交換技能',
		finish: '完成技能階段',
		loading: '載入技能資訊中...'
	},
	identifyPhase: {
		heading: '鑑人階段',
		questions: { laoChaoFeng: '誰是老朝奉？', xuYuan: '誰是許愿？', fangZhen: '誰是方震？' },
		stakes: {
			laoChaoFeng: '許愿陣營過半數選對，就得 1 分。',
			xuYuan: '沒找到的話，許愿陣營得 2 分。',
			fangZhen: '沒找到的話，許愿陣營得 1 分。'
		},
		submit: '送出選擇',
		progressLabel: '投票進度',
		progress: (voted: number, total: number) => `${voted}／${total} 人已投票`,
		submittedWaiting: '已送出，等其他玩家投票',
		noVote: '你的角色不用投票，等其他玩家選完',
		waitingForHost: '全員已投票，等房主公布結果',
		readyToPublish: '全員已投票，可以公布結果',
		publishing: '公布中...',
		publish: '公布結果',
		submitted: '已提交鑑人投票',
		submitFailed: '提交失敗',
		submitNetworkError: '提交失敗，請檢查網路連接',
		publishFailed: '公布失敗',
		publishNetworkError: '公布失敗，請檢查網路連接',
		playerVoted: (voted: number, total: number) => `有玩家完成投票 (${voted}/${total})`
	},
	discussion: {
		label: '討論與私人筆記',
		heading: (round: number) => `第 ${round} 輪・討論`,
		showNotes: '私人筆記',
		hideNotes: '收起筆記',
		viewSeats: '查看座位 ›',
		retry: '重試',
		loadFailed: '載入失敗',
		loading: '載入座位與筆記中…',
		noteRound: '筆記輪次',
		round: (round: number) => `第 ${round} 輪`,
		referenceLabel: '本輪參考資訊',
		viewLabel: '筆記視圖',
		byPlayer: '按玩家記錄',
		byArtifact: '按獸首對照',
		privacy: '私人筆記・只有你看得到',
		conflict: '有版本衝突',
		notSynced: '尚未同步',
		saving: '儲存中…',
		saved: '已儲存',
		roundLocked: (round: number) => `🔒 第 ${round} 輪已結束，筆記只能查看。`,
		readOnly: '遊戲已結束，筆記僅供回看。',
		sort: '排序',
		bySpeaking: '依發言',
		byAction: '依行動',
		noSeats: '此局未建立座位，以行動順序查看。',
		availableAfterDiscussion: '本輪進入討論後即可記錄；可切換輪次查看先前筆記。',
		roundArtifactsLabel: '本輪獸首・我的鑑定',
		myIdentification: '我的鑑定',
		artifactSuffix: '首',
		artifactResult: (artifact: string, result: string) => `${artifact}：${result}`,
		notIdentified: '未鑑定',
		claims: { genuine: '真品', fake: '贗品', unable: '無法鑑定' },
		notRecorded: '未記錄',
		attacked: '被攻擊',
		actionPosition: (position: number) => `第 ${position} 位行動`,
		notActed: '尚未行動',
		actionOrder: (position: string | number) => `行動 ${position}`,
		speakingPosition: (position: string | number) => `發言 ${position}`
	},
	notes: {
		hasMemo: '有備註',
		empty: '尚未記錄',
		selfSuffix: '（你）',
		alignments: { good: '好人', unknown: '未知', bad: '壞人' },
		alignmentLabel: (nickname: string) => `${nickname}的陣營判斷`,
		guessRole: '猜角色',
		guessRoleOf: (nickname: string) => `猜${nickname}的角色`,
		alignmentWithRole: (alignment: string, role: string) => `${alignment}：${role}`,
		recordClaim: (nickname: string, artifact: string) => `記錄${nickname}的${artifact}說法`,
		recordRound: (nickname: string) => `記錄${nickname}這一輪被攻擊或無法鑑定`,
		memo: '備註（選填）',
		addMemo: '＋備註',
		nextPlayer: (nickname: string) => `下一位：${nickname}`,
		done: '記完了',
		conflictMessage: '另一個分頁或裝置已修改此筆記，本次輸入仍保留。',
		useCloud: '使用雲端版本',
		keepMine: '保留本次修改',
		notSyncedRetry: '尚未同步，請重試',
		unsyncedDraft: '有尚未同步的草稿，請重試'
	},
	seatOrder: {
		title: '固定座位',
		description: '沿箭頭往左鄰，最後接回 1 號。三輪座位固定。',
		circleLabel: '依左鄰方向的固定座位',
		position: (from: number, to: number) => `${from} 號 → ${to} 號`,
		noSeats: '此局未建立座位，可依行動順序查看筆記。'
	},
	artifacts: {
		expand: '展開獸首',
		collapse: '收起獸首',
		unable: '無法鑑定',
		notIdentified: '未鑑定',
		removeChip: (artifact: string) => `減少投給${artifact}的籌碼`,
		addChip: (artifact: string) => `增加投給${artifact}的籌碼`,
		tapToIdentify: '點擊上方的獸首進行鑑定',
		remaining: '剩餘鑑定次數',
		allUsed: '已用完所有鑑定次數',
		roleCannotIdentify: '你的角色無法鑑定獸首'
	},
	voting: {
		phase: '投票階段',
		onlineHeading: '把籌碼放到生肖下方',
		progressLabel: '投票提交進度',
		submitted: '已提交',
		loadingChips: '正在載入籌碼...',
		chipsInHand: '手中籌碼',
		chipsOnTable: '已放上桌',
		chipsMustUse: '仍須投出',
		chipsKept: '提交後保留',
		submittedPlayers: '已提交玩家',
		submissionStatus: '已提交',
		noneSubmitted: '尚未有人提交',
		locked: '你的投票已鎖定',
		lockedHint: '等待其他玩家提交；全員完成前不會公開票數。',
		finalRoundWarning: (chips: number) => `第三輪必須再分配 ${chips} 枚籌碼才能提交。`,
		keepAll: '確認保留全部籌碼',
		submitChips: (chips: number) => `確認提交 ${chips} 枚籌碼`,
		hostDescription: '請為每個獸首分配投票數',
		guestDescription: '房主正在設定投票數',
		submitResult: '提交投票結果',
		hostSetting: '房主設定中',
		confirmHeading: '確認本輪投票',
		zeroVotes: '本輪不投籌碼，全部保留至下一輪。',
		cannotUndo: '提交後不可取消或修改。',
		submitting: '提交中...',
		confirmAndLock: '確認並鎖定',
		confirmDescription: '請確認以下投票結果：',
		revealWarning: '提交後將公布排名第二的獸首真偽',
		confirmSubmit: '確認提交',
		needOneVote: '請至少為一個獸首分配投票數',
		submitSuccess: '投票提交成功',
		submitFailed: '提交投票失敗',
		submitNetworkError: '提交投票失敗，請檢查網路連接',
		loadFailed: '載入投票狀態失敗',
		loadNetworkError: '載入投票狀態失敗，請檢查網路連接',
		finalRoundRemaining: (chips: number) => `第三輪還有 ${chips} 枚籌碼必須投出`,
		votesLocked: '投票已鎖定，無法修改'
	},
	voteResult: {
		collapse: '收起結果',
		expand: '查看投票結果',
		title: '投票結果公布',
		description: '本輪投票已完成',
		resultsLabel: '四個獸首投票結果',
		colorVotes: (artifact: string) => `${artifact}顏色票數`,
		noChips: '本輪無籌碼',
		chipLabel: (color: string, chips: number) => `${color}籌碼 ${chips} 枚`,
		firstPlacePending: '第一名 · 真偽待揭曉',
		secondPlace: (authenticity: string) => `第二名 · ${authenticity}`,
		loading: '載入投票結果中...',
		starting: '啟動中...',
		startRound: (round: number) => `開始第 ${round} 輪`,
		syncFailed: '下一輪已開始，但畫面同步失敗，請重新整理',
		startFailed: '開始下一輪失敗',
		startNetworkError: '開始下一輪失敗，請檢查網路連接'
	},
	settlement: {
		calculating: '計算中...',
		calculate: '進行遊戲結算',
		wins: (winner: string) => `${winner}獲勝！`,
		failed: '結算失敗',
		networkError: '結算失敗，請檢查網路連接'
	},
	rematch: {
		create: '再玩一局',
		createHint: (isPublic: boolean): string =>
			isPublic ? '沿用同一個房號、設定和 Discord 連結' : '沿用同一個房號、密碼和設定',
		join: '加入下一局',
		openHint: '新局已經開好，不用再輸入密碼，看完結果再加入也可以',
		closed: '下一局已經開始了',
		waiting: '等房主按「再玩一局」，會沿用同一個房間',
		failed: '再玩一局失敗，請再試一次'
	},
	finalResult: {
		wins: '獲勝',
		youWon: '你的陣營贏了',
		youLost: '你的陣營輸了',
		score: '許愿陣營得分',
		threshold: (points: number) => `達到 ${points} 分即獲勝`,
		breakdownHeading: '分數怎麼來的',
		recapHeading: '三輪入選',
		unrevealed: '未公開',
		emptyRound: '沒有入選紀錄',
		identifications: {
			laoChaoFeng: { found: '許愿陣營找出老朝奉', missed: '許愿陣營沒找出老朝奉' },
			xuYuan: { found: '老朝奉找出許愿', missed: '老朝奉沒找出許愿' },
			fangZhen: { found: '藥不然找出方震', missed: '藥不然沒找出方震' }
		},
		picked: (nickname: string) => `選了${nickname}`,
		pickedVotes: (nickname: string, votes: number, required: number) =>
			`最多人選${nickname}：${votes} 票，需要 ${required} 票`,
		actual: (nickname: string) => `正確是${nickname}`,
		none: '無',
		viewVotes: '每個人選了誰',
		votedFor: '選了',
		playersHeading: '所有人的角色',
		unknownRole: '未知角色'
	},
	history: {
		title: '行動歷史',
		loading: '載入中...',
		chooseRound: '選擇輪次',
		myActions: '我做了什麼',
		verbs: {
			identify_artifact: '鑑定',
			identify_player: '鑑定',
			attack_player: '攻擊',
			block_artifact: '封鎖',
			swap_artifacts: '交換真偽',
			fool_player: '迷惑',
			blocked_by_attack: '無法行動',
			skip: '跳過',
			unknown: '其他行動'
		},
		outcomes: { done: '成功', failed: '沒有成功' },
		effectiveIn: (round: number) => `第 ${round} 輪生效`,
		attackedNote: '這一輪你被攻擊，鑑定與技能都沒有生效。',
		notYourTurn: '這一輪還沒輪到你行動。',
		noActions: '這一輪沒有行動紀錄。',
		voteResult: '投票結果',
		notVotedYet: '投票結束後才會公布。',
		firstPlace: '第一名',
		secondPlace: '第二名',
		notRevealed: '真偽未公開',
		playerOrder: '行動順序',
		orderLabel: (round: number) => `第 ${round} 輪行動順序`,
		noRounds: '遊戲尚未開始',
		unavailable: '無法獲取行動歷史',
		networkError: '網路錯誤'
	},
	game: {
		pageTitle: (roomName: string) => `遊戲中 - ${roomName} - 古董局中局非官方APP`,
		pageDescription: (roomName: string) => `正在房間 ${roomName} 進行古董局中局桌遊對局`,
		loading: '載入遊戲中...',
		waitingForSync: '連線不穩，等待同步最新狀態…',
		loadingResult: '載入最終結果中...',
		nameSeparator: '、',
		leftRoom: '已離開房間，等待玩家重新加入',
		waitingForPlayer: { before: '等待', after: '行動中...' },
		waitingForOthers: '等待其他玩家行動中...',
		startVoting: '開始投票',
		waitForHost: '討論完畢後，由房主開始投票。',
		confirmIdentifyTitle: '確認鑑定',
		confirmIdentify: (artifact: string) => `確定要鑑定 ${artifact} 嗎？`,
		confirmIdentifyFallback: '確定要鑑定此獸首嗎？',
		staleTitle: '數據已過期',
		staleMessage: '獸首數據還停留在上一輪，請重新整理頁面以獲取最新數據。',
		reload: '重新整理',
		noIdentificationsLeft: '你已經用完所有鑑定次數',
		artifactUnavailable: '此獸首無法鑑定',
		identified: (artifact: string, result: string) => `你鑑定了${artifact}，結果：${result}`,
		unableToIdentify: (artifact: string) => `${artifact}無法鑑定`,
		identifyNetworkError: '鑑定獸首失敗，請檢查網路連接',
		noPlayerChecksLeft: '你沒有剩餘的鑑人次數',
		alreadyIdentified: (nickname: string, camp: string) =>
			`你已經鑑定過 ${nickname}，陣營：${camp}`,
		identifiedPlayer: (nickname: string, camp: string) => `你鑑定了 ${nickname}，陣營：${camp}`,
		playerUnavailable: '無法鑑定此玩家',
		identifyPlayerFailed: '鑑定失敗',
		identifyPlayerNetworkError: '鑑定玩家失敗，請檢查網路連接',
		noBlocksLeft: '你沒有剩餘的封鎖次數',
		blocked: (artifact: string) => `成功封鎖 ${artifact}`,
		blockFailed: '封鎖獸首失敗',
		blockNetworkError: '封鎖獸首失敗，請檢查網路連接',
		noAttacksLeft: '你沒有剩餘的攻擊次數',
		attacked: (nickname: string) => `成功攻擊 ${nickname}`,
		attackFailed: '攻擊失敗',
		attackNetworkError: '攻擊玩家失敗，請檢查網路連接',
		noSwapsLeft: '你沒有剩餘的交換次數',
		swapped: '交換真偽成功',
		swapFailed: '交換真偽失敗',
		swapNetworkError: '交換真偽失敗，請檢查網路連接',
		assigned: (nickname: string) => `你指派了 ${nickname} 作為下一位玩家`,
		assignFailed: '指派下一位玩家失敗',
		assignNetworkError: '指派下一位玩家失敗，請檢查網路連接',
		discussionStarted: '已進入討論階段',
		discussionFailed: '進入討論階段失敗',
		discussionNetworkError: '進入討論階段失敗，請檢查網路連接',
		votingStarted: '投票階段已開始',
		votingFailed: '開始投票失敗',
		votingNetworkError: '開始投票失敗，請檢查網路連接',
		alreadyFinished: (winner: string) => `遊戲已結束！${winner}獲勝！`,
		finished: (winner: string) => `遊戲結束！${winner}獲勝！`,
		resultPublished: '投票結果已公布',
		roundStarted: (round: number) => `第 ${round} 輪已開始`,
		identificationStarted: '進入鑑人階段',
		roomLoadFailed: '載入房間失敗',
		loadNetworkError: '載入遊戲失敗，請檢查網路連接'
	},
	honors: {
		overall: { title: '鑑局魁首', comment: '千局磨一眼，勝負見真章。', seal: '魁' },
		fallback: { title: '角色名家', comment: '每一場勝利，都是入局的證明。', seal: '席' },
		// 以資料庫中的角色名稱為鍵
		roles: {
			許愿: { title: '慧眼識珍', comment: '真偽藏得再深，也逃不過你的眼。', seal: '鑑' },
			方震: { title: '洞若觀火', comment: '古董尚有假，人心已看穿。', seal: '察' },
			黃煙煙: { title: '煙中辨玉', comment: '迷霧未散，真品已在心中。', seal: '玉' },
			木戶加奈: { title: '博古通今', comment: '以見識為尺，量出器物真章。', seal: '博' },
			姬云浮: { title: '藏鋒守拙', comment: '不急著亮底牌，自有破局時。', seal: '藏' },
			老朝奉: { title: '偷天換日', comment: '真品入袖，贗品登堂。', seal: '換' },
			藥不然: { title: '笑裡藏刀', comment: '笑意未退，偷襲已至。', seal: '襲' },
			鄭國渠: { title: '封局藏真', comment: '封住一件寶，攪動整盤局。', seal: '封' }
		}
	},
	leaderboard: {
		skipToContent: '跳至排行榜內容',
		navLabel: '排行榜導覽',
		brandLabel: '古董局中局首頁',
		logoAlt: '古董局中局羊首圓印 Logo',
		brandTagline: '玩家榮譽 · 名家榜',
		footer: '古董局中局 · 非官方桌遊輔助工具',
		terms: '使用者條款',
		roleHeading: (roleName: string) => `${roleName}勝場榜`,
		heading: '玩家勝場榜',
		nameSeparator: '、',
		andOthers: (names: string, count: string) => `${names}等 ${count} 位`,
		eyebrow: '以勝場為證，為名家留席',
		roleIntro: (roleName: string) => `每一次扮演${roleName}，都留下屬於你的戰績。`,
		intro: '有人慧眼識珍，有人偷天換日。',
		roleIntroSecond: '在這一席，與同道一較高下。',
		introSecond: '每一場對局，都為名家榜添上一筆。',
		viewRankings: '查看勝場排名',
		roleHonors: '八席名家',
		honorLabel: '本榜榮譽',
		roleHonorLabel: (roleName: string) => `${roleName} · 專屬榮譽`,
		overallHonorLabel: '總勝場 · 最高榮譽',
		tiedWinners: (count: string) => `並列得主 · ${count} 位`,
		winner: '本榜得主',
		noWinner: '首勝待開',
		vacant: '虛位以待',
		statsLabel: '本榜統計',
		rankedPlayers: '上榜玩家',
		completedGames: '完成對局',
		mostWins: '本榜最高勝場',
		playerUnit: unit('位'),
		gameUnit: unit('場'),
		winUnit: unit('勝'),
		scope: '統計範圍',
		allTime: '歷來累計',
		rankingsEyebrow: '勝場見真章',
		roleRankings: (roleName: string) => `${roleName}名家錄`,
		rankings: '群英名次錄',
		refresh: '更新排名',
		categories: '排行榜分類',
		overall: '總勝場榜',
		updating: '正在更新榜單…',
		roleTableLabel: (roleName: string) => `${roleName}勝場排名`,
		tableLabel: '玩家勝場排名',
		rank: '名次',
		player: '玩家',
		wins: '勝場',
		games: '出場',
		winRate: '勝率',
		guestInitial: '客',
		emptySeal: '席',
		emptyHeading: '此席，靜候第一位名家。',
		roleEmpty: (roleName: string) => `還沒有扮演${roleName}的完成對局。`,
		empty: '目前還沒有可列入排行的完成對局。',
		emptyHint: '完成一場遊戲，讓你的名字登上名家錄。',
		startGame: '回首頁，邀友開局',
		tableFooter: (count: string) => `共 ${count} 位玩家 · 顯示前 10 名`,
		rulesEyebrow: '榜上有名，自有章法',
		rulesHeading: '入榜規則',
		rules: {
			wins: {
				title: '勝場為先',
				text: '依累計勝場由高至低排序；同勝場並列名次，例如 1、1、3。'
			},
			games: {
				title: '一局一筆',
				text: '只計正式完成的對局。未完成或強制結束不計入，結束後離房仍保留戰績。'
			},
			roles: {
				title: '各席有主',
				text: '角色勝場只計扮演該角色的獲勝對局。至少一勝才授予榮譽，同分並列得主。'
			}
		},
		updateNote: '完成結算後，點選「更新排名」查看最新戰績。',
		honorsEyebrow: '一角一絕，各有千秋',
		honorsNote: '以角色累計勝場，記下每一席的得主。',
		roleHonorLink: (roleName: string, title: string) => `${roleName}・${title}勝場榜`,
		roleWinner: '本席得主',
		noRoleWinner: '尚待首勝',
		errorEyebrow: '名家榜',
		unavailable: '榜單暫時無法載入',
		notFound: '找不到這份榜單',
		reload: '重新載入',
		backToOverall: '返回總勝場榜'
	},
	userStats: {
		eyebrow: '個人檔案',
		title: '歷史戰績',
		loadingLabel: '正在載入歷史戰績',
		loading: '載入戰績中',
		loadFailed: '無法載入戰績資料',
		loadError: '載入戰績時發生錯誤',
		reload: '重新載入',
		winRateLabel: (winRate: number) => `整體勝率 ${winRate}%`,
		overallWinRate: '整體勝率',
		career: '生涯表現',
		winRate: '勝率',
		completedGames: '完成對局',
		games: (count: number) => `${count} 場`,
		totalWins: '累計勝場',
		wins: (count: number) => `${count} 勝`,
		winUnit: unit('勝'),
		campsEyebrow: '雙方陣營',
		campWins: '陣營勝場',
		appearances: '出場次數',
		roleUsage: '角色使用',
		roleAppearances: (roleName: string, count: number) => `${roleName}出場 ${count} 次`,
		times: (count: number) => `${count} 次`,
		noRoles: '尚無角色使用資料',
		recentFive: '最近五場',
		records: '對局紀錄',
		points: (score: number) => `${score} 分`,
		unknownDate: '未知',
		dateTime: (date: Date) =>
			date.toLocaleDateString('zh-TW', {
				year: 'numeric',
				month: '2-digit',
				day: '2-digit',
				hour: '2-digit',
				minute: '2-digit'
			}),
		noGames: '尚無完成的遊戲記錄'
	},
	editProfile: {
		title: '編輯個人資料',
		email: '電子郵件',
		emailLocked: '電子郵件無法修改',
		nickname: '暱稱',
		nicknamePlaceholder: '請輸入暱稱',
		avatarUrl: '頭像 URL',
		avatarHint: '選填，只支援 Google 帳號的圖片網址；留空將使用預設頭像',
		save: '儲存',
		saving: '儲存中...',
		nicknameRequired: '暱稱不能為空',
		nicknameTooLong: '暱稱不能超過 50 個字符',
		updateFailed: '更新失敗',
		updateRetry: '更新失敗，請稍後再試'
	},
	navigation: {
		menu: '選單',
		home: '首頁',
		tutorial: '教學影片',
		terms: '使用者條款',
		login: '登入/註冊'
	},
	userArea: {
		editProfile: '編輯個人資料',
		history: '歷史戰績',
		logout: '登出'
	},
	home: {
		pageTitle: '古董局中局桌遊輔助工具｜MOA 非官方 App・免下載',
		description:
			'MOA 是《古董局中局》的免費非官方網頁桌遊輔助工具，支援 6–8 人使用手機、平板或電腦加入房間，協助鑑定、投票與遊戲流程。免下載，建議搭配實體桌遊使用。',
		subtitle: '運用智慧與判斷，識破局中真偽',
		backToRoom: '回到房間',
		createRoom: '創建房間',
		joinRoom: '加入房間',
		leaderboardLink: '玩家排行榜 · 八席名家',
		footer: '傳承千年智慧，品鑑古董真偽',
		reviewLastGame: '回看上一局'
	},
	landing: {
		skipToContent: '跳至主要內容',
		navLabel: '主要導覽',
		brandLabel: '古董局中局首頁',
		logoAlt: '古董局中局羊首圓印 Logo',
		tagline: '非官方桌遊輔助工具',
		menu: '選單',
		nav: {
			features: '遊戲特色',
			howToPlay: '如何開始',
			faq: '常見問題',
			leaderboard: '玩家排行榜',
			login: '登入／註冊'
		},
		heroEyebrow: '以古董為引，以人心為局',
		heroSubtitle: '一席古董，滿局人心。',
		start: '立即開始遊戲',
		watchTutorial: '觀看教學影片',
		companionNote: 'MOA 非官方輔助工具 · 建議搭配實體桌遊使用',
		sceneLabel: '十二獸首中的虎首、龍首與牛首藏品展示',
		sceneCaption: '十二獸首 · 真偽待辨',
		artifacts: {
			tiger: { name: '虎首', note: '寅 · 藏品之三', alt: '虎首石雕，張口露齒的生肖藏品' },
			ox: { name: '牛首', note: '丑 · 藏品之二', alt: '牛首石雕，帶有彎角的生肖藏品' },
			dragon: {
				name: '龍首',
				note: '辰 · 藏品之五',
				alt: '龍首石雕，刻有細緻鱗紋與龍角的生肖藏品'
			}
		},
		seal: '待鑑',
		figureCaption: '藏品有真偽，人心有深淺。',
		factsLabel: '遊戲資訊',
		facts: {
			playersUnit: '人',
			players: '好友同席，推理交鋒',
			durationUnit: '分鐘',
			duration: '一場真假難辨的對局',
			noDownload: '免下載',
			noDownloadText: '打開瀏覽器，即可入局'
		},
		explore: '往下，細看這一局',
		featuresEyebrow: '局中有局 · 遊戲特色',
		featuresHeading: ['鑑的是古董，', '讀的是人心。'] as [string, string],
		featuresIntro: [
			'一場好局，不只考驗眼力。',
			'從藏品到同桌的每一個人，',
			'都有值得細讀的線索。'
		] as [string, string, string],
		genuineMark: '真',
		fakeMark: '偽',
		features: {
			artifacts: {
				number: '壹',
				title: '辨物，眼見未必為真。',
				text: '十二獸首，真偽交錯。從每一次鑑定中尋找線索，拼出藏品背後的真相。'
			},
			people: {
				number: '貳',
				title: '識人，聽懂話外之音。',
				text: '每個身份都有自己的能力與立場。交換情報、試探盟友，也留意那些刻意隱瞞的細節。'
			},
			decision: {
				number: '參',
				title: '破局，讓判斷成為勝負。',
				text: '線索未必完整，選擇卻已在眼前。與朋友推理、辯論，為你相信的答案投下關鍵一票。'
			}
		},
		howEyebrow: '入局指南 · 如何開始',
		howHeading: '三步，入局。',
		firstTime: '第一次玩？先看教學',
		steps: {
			signIn: { title: '登入，準備入席', text: '使用 Google 帳號或註冊登入，準備好你的玩家身份。' },
			createRoom: {
				title: '開房，邀友同局',
				text: '由一位玩家建立房間，將房間名稱與密碼分享給朋友。'
			},
			start: {
				title: '人齊，開始鑑寶',
				text: '集合 6–8 位玩家，搭配實體桌遊，展開這一場推理對決。'
			}
		},
		faqEyebrow: '入席之前 · 常見問題',
		faqHeading: '先解惑，再破局。',
		faqIntro: '把疑問留在這裡，把推理帶到桌上。',
		// 以頁面錨點為鍵
		faq: {
			'faq-about-moa': {
				question: 'MOA 是什麼？是古董局中局官方 App 嗎？',
				answer:
					'MOA 是《古董局中局》的免費非官方網頁桌遊輔助工具，不是官方 App。它協助玩家建立或加入房間、進行獸首鑑定與投票，以及記錄遊戲流程。'
			},
			'faq-about-game': {
				question: '古董局中局是什麼遊戲？',
				answer:
					'《古董局中局》是一款結合身份推理、古董鑑定與策略博弈的多人桌遊。玩家扮演不同角色，在交流情報與辨別真偽的過程中，完成各自的陣營目標。'
			},
			'faq-players-duration': {
				question: '古董局中局需要幾個人？一局要多久？',
				answer:
					'MOA 支援 6–8 位玩家，一局遊戲約 30–60 分鐘，實際時間依討論節奏而異。第一次遊玩時，建議多留一些時間熟悉角色與規則。'
			},
			'faq-devices': {
				question: '需要下載 App 嗎？手機可以玩嗎？',
				answer:
					'不需要下載 App。MOA 可在手機、平板或電腦的瀏覽器中使用，需保持網路連線。每位玩家使用自己的裝置登入，即可加入同一個房間。'
			},
			'faq-invite-friends': {
				question: '如何開局並邀請朋友加入房間？',
				answer:
					'先登入 MOA，由一位玩家建立房間，將房間名稱與密碼分享給朋友。其他玩家登入後選擇加入房間，輸入相同資訊；集合 6–8 人並完成房間內的準備流程後即可開始。'
			},
			'faq-public-rooms': {
				question: '如何和其他玩家一起玩？',
				answer:
					'建立房間時選擇「公開房」並貼上你的 Discord 邀請連結，房間就會出現在首頁，任何登入的玩家都能直接加入，不需要密碼。MOA 不提供語音，請加入房主的 Discord 頻道討論。'
			},
			'faq-price': {
				question: 'MOA 需要付費嗎？',
				answer: 'MOA 目前免費提供完整的桌遊輔助功能，註冊帳號或使用 Google 帳號登入即可使用。'
			},
			'faq-physical-game': {
				question: '還需要準備實體桌遊嗎？',
				answer:
					'建議搭配《古董局中局》實體桌遊使用。MOA 是非官方輔助工具，協助進行遊戲流程與資訊記錄，讓大家更專注於桌上的交流與推理。'
			},
			'faq-back-home': {
				question: '進入登入畫面後，如何回到首頁？',
				answer:
					'點選登入畫面左上角的「返回首頁」即可回到 MOA 公開首頁，不需要先登入。註冊與忘記密碼頁面也有相同的返回入口。'
			}
		},
		needHelp: '使用時遇到問題？',
		reportIssue: '到 GitHub 回報問題',
		closingEyebrow: '好友已候，靜待開局',
		closingHeading: '這一局，等你入席。',
		closingText: '傳承千年智慧，品鑑古董真偽。',
		register: '註冊，開始第一局',
		footerNavLabel: '頁尾導覽',
		terms: '使用者條款',
		tutorial: '教學影片',
		copyright: (year: number) => `© ${year} 古董局中局非官方APP`,
		closingLine: '為每一場相聚，留一席好局。'
	},
	updates: {
		sectionTitle: '公告區',
		viewAllAnnouncements: '查看全部公告',
		pageTitle: '更新公告｜古董局中局',
		pageDescription: '古董局中局非官方APP各版本新增的功能與修正的問題。',
		title: '更新公告',
		intro: '每次更新中，玩家會注意到的新功能與修正。',
		viewAll: '查看更新內容',
		dismiss: '關閉更新公告'
	},
	terms: {
		pageTitle: '使用者條款｜古董局中局',
		pageDescription: '古董局中局非官方APP的使用者條款、帳號規範、智慧財產權與服務說明。',
		title: '使用者條款',
		lastUpdated: '最後更新日期：2025年11月6日',
		accept: {
			heading: '1. 接受條款',
			text: '歡迎使用古董局中局非官方APP（以下簡稱「本服務」）。使用本服務即表示您同意遵守以下使用者條款。如果您不同意這些條款，請勿使用本服務。'
		},
		service: {
			heading: '2. 服務說明',
			text: '本服務是一個古董局中局桌遊的線上輔助工具，提供玩家進行互動遊戲的輔助功能。我們保留隨時修改、暫停或終止服務的權利，恕不另行通知。'
		},
		account: {
			heading: '3. 使用者帳號',
			text: '註冊帳號時，您必須提供真實、準確的資訊。您有責任維護帳號的安全性，並對所有透過您的帳號進行的活動負責。',
			rules: {
				age: '您必須年滿 13 歲才能使用本服務',
				single: '每位使用者僅能註冊一個帳號',
				sharing: '不得與他人共用您的帳號',
				report: '如發現帳號遭到未經授權的使用，請立即通知我們'
			}
		},
		conduct: {
			heading: '4. 使用規範',
			text: '使用本服務時，您同意不會：',
			rules: {
				content: '發布任何違法、騷擾、誹謗、辱罵、威脅、有害、粗俗、淫穢或其他不當的內容',
				impersonation: '冒充他人或虛報您與任何人或實體的關係',
				malware: '上傳含有病毒、木馬程式或其他惡意代碼的檔案',
				interference: '干擾或破壞本服務或與本服務相關的伺服器和網路',
				automation: '使用任何自動化工具（如機器人、爬蟲）存取本服務',
				harm: '進行任何可能損害本服務或其他使用者的行為'
			}
		},
		property: {
			heading: '5. 智慧財產權',
			text: '本服務及其所有內容、功能和特色的所有權利、所有權和利益（包括但不限於軟體、文字、圖像、圖形、標誌和商標）均屬於本網站或其授權人所有。古董局中局原作版權歸原作者所有。'
		},
		privacy: {
			heading: '6. 隱私政策',
			text: '我們重視您的隱私。使用本服務時收集的個人資訊將按照我們的隱私政策處理。註冊即表示您同意我們收集和使用您的資訊。'
		},
		disclaimer: {
			heading: '7. 免責聲明',
			text: '本服務按「現狀」提供，不提供任何明示或暗示的保證。我們不保證服務不會中斷、及時、安全或無錯誤。'
		},
		liability: {
			heading: '8. 責任限制',
			text: '在法律允許的最大範圍內，本網站及其關聯公司、董事、員工或代理人對於因使用或無法使用本服務而產生的任何直接、間接、偶然、特殊或後果性損害概不負責。'
		},
		termination: {
			heading: '9. 帳號終止',
			text: '我們保留在不事先通知的情況下，因任何原因暫停或終止您的帳號和存取本服務權限的權利，包括但不限於違反這些條款的行為。'
		},
		changes: {
			heading: '10. 條款變更',
			text: '我們可能會不時更新這些條款。變更後的條款將在本頁面公布，並標註最後更新日期。繼續使用本服務即表示您接受修改後的條款。'
		},
		contact: {
			heading: '11. 聯絡我們',
			text: '如對本使用者條款有任何疑問，請聯絡客服信箱：'
		},
		backToRegister: '返回註冊頁面'
	},
	pwa: {
		updateAvailableTitle: '有新版本',
		updateAvailableDescription: '更新只需幾秒，不會影響帳號與戰績。',
		later: '稍後',
		updating: '更新中…',
		update: '立即更新'
	}
};

export type Messages = typeof zhTW;
