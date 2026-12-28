/**
 * 所有完賽入口共用的結算明細讀取。
 * 同時只執行一筆；失敗不拋錯，由下一次輪詢或重連重試。
 */
export function createFinalResultLoader<T extends { success: boolean }>(options: {
	fetchResult: () => Promise<T | null>;
	hasResult: () => boolean;
	onResult: (result: T) => void;
}) {
	let inFlight: Promise<void> | null = null;

	async function run() {
		try {
			const result = await options.fetchResult();
			// 等待期間可能已由完賽事件取得明細。
			if (result?.success && !options.hasResult()) options.onResult(result);
		} catch (error) {
			console.error('獲取最終結果失敗，稍後重試:', error);
		}
	}

	return {
		load(): Promise<void> {
			if (options.hasResult()) return Promise.resolve();
			inFlight ??= run().finally(() => {
				inFlight = null;
			});
			return inFlight;
		}
	};
}
