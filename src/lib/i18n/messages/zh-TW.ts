/**
 * 繁體中文字典，也是其他語言的型別基準。
 * 含變數的文字使用函式，參數型別同樣會約束其他語言。
 */
export const zhTW = {
	common: {
		siteName: '古董局中局',
		close: '關閉'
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
	pwa: {
		offlineReadyTitle: '離線模式已就緒',
		offlineReadyDescription: '應用程式現在可以離線使用',
		updateAvailableTitle: '新版本可用',
		updateAvailableDescription: '點擊更新以使用最新版本',
		update: '更新'
	}
};

export type Messages = typeof zhTW;
