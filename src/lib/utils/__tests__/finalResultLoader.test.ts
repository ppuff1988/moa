import { describe, expect, it, vi } from 'vitest';
import { createFinalResultLoader } from '../finalResultLoader';

type Result = { success: boolean; winner: string };

function setup(fetchResult: () => Promise<Result | null>) {
	let result: Result | null = null;
	const onResult = vi.fn((next: Result) => (result = next));
	const loader = createFinalResultLoader({
		fetchResult,
		hasResult: () => result !== null,
		onResult
	});
	return { loader, onResult, setResult: (next: Result) => (result = next) };
}

describe('createFinalResultLoader', () => {
	it('失敗後可重試，成功後不再讀取或重複通知', async () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => {});
		const fetchResult = vi
			.fn<() => Promise<Result | null>>()
			.mockRejectedValueOnce(new Error('斷線'))
			.mockResolvedValueOnce(null)
			.mockResolvedValue({ success: true, winner: '許愿陣營' });
		const { loader, onResult } = setup(fetchResult);
		await loader.load();
		await loader.load();
		expect(onResult).not.toHaveBeenCalled();
		await loader.load();
		await loader.load();
		expect(onResult).toHaveBeenCalledTimes(1);
		expect(fetchResult).toHaveBeenCalledTimes(3);
		error.mockRestore();
	});

	it('多個完賽入口同時觸發時只讀取一次', async () => {
		const fetchResult = vi.fn(async () => ({ success: true, winner: '許愿陣營' }));
		const { loader, onResult } = setup(fetchResult);
		await Promise.all([loader.load(), loader.load(), loader.load()]);
		expect(fetchResult).toHaveBeenCalledTimes(1);
		expect(onResult).toHaveBeenCalledTimes(1);
	});

	it('等待期間已由事件取得明細時不覆蓋', async () => {
		const { loader, onResult, setResult } = setup(async () => {
			setResult({ success: true, winner: '事件' });
			return { success: true, winner: '讀取' };
		});
		await loader.load();
		expect(onResult).not.toHaveBeenCalled();
	});
});
