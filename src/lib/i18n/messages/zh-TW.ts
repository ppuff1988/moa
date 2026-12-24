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
	pwa: {
		offlineReadyTitle: '離線模式已就緒',
		offlineReadyDescription: '應用程式現在可以離線使用',
		updateAvailableTitle: '新版本可用',
		updateAvailableDescription: '點擊更新以使用最新版本',
		update: '更新'
	}
};

export type Messages = typeof zhTW;
