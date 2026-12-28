/**
 * Email Queue Worker 啟動腳本
 * 這是一個獨立的進程，用於處理郵件隊列
 *
 * 使用方式：
 * npm run worker:email
 */
import {
	isEmailWorkerRunning,
	startEmailWorker,
	stopEmailWorker
} from '../src/lib/server/email-worker';
import { getQueueStatus } from '../src/lib/server/email-queue';
import { clearHeartbeat, HEARTBEAT_INTERVAL_MS, writeHeartbeat } from './email-worker-health.js';
import dotenvFlow from 'dotenv-flow';

// 使用 dotenv-flow 載入環境變數
dotenvFlow.config({
	node_env: process.env.NODE_ENV || 'development',
	default_node_env: 'development',
	path: process.cwd()
});

/** 每幾次心跳顯示一次隊列狀態 */
const BEATS_PER_STATUS_LOG = 3;

let shuttingDown = false;

console.log('📬 郵件隊列 Worker');
console.log('=====================================');
console.log(`環境: ${process.env.NODE_ENV || 'development'}`);
console.log(`資料庫: ${process.env.DATABASE_URL?.replace(/:[^:@]+@/, ':***@') || '未配置'}`);
console.log('=====================================\n');

async function beat(count = 0): Promise<void> {
	try {
		const status = await getQueueStatus();
		if (shuttingDown || !isEmailWorkerRunning()) return;
		writeHeartbeat();
		if (count % BEATS_PER_STATUS_LOG === 0) {
			console.log('📊 隊列狀態:', {
				待處理: status.created,
				等待重試: status.retry,
				處理中: status.active,
				已完成: status.completed,
				失敗: status.failed,
				總計: status.total
			});
		}
	} catch (error) {
		// 不更新心跳；持續失敗時健康檢查會轉為 unhealthy
		console.error('獲取狀態時出錯:', error);
	}
	if (!shuttingDown) setTimeout(() => void beat(count + 1), HEARTBEAT_INTERVAL_MS);
}

async function shutdown(signal: string): Promise<void> {
	if (shuttingDown) return;
	shuttingDown = true;
	console.log(`\n🛑 收到 ${signal} 信號，等待進行中的郵件完成...`);

	try {
		clearHeartbeat();
		await stopEmailWorker();
		process.exit(0);
	} catch (error) {
		console.error('❌ Worker 關閉時出錯:', error);
		process.exit(1);
	}
}

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));

async function main() {
	try {
		clearHeartbeat();
		await startEmailWorker();
		if (shuttingDown) return;
		console.log('\n✅ Worker 已啟動，正在監聽郵件隊列...\n');
		await beat();
	} catch (error) {
		if (shuttingDown) return;
		console.error('❌ Worker 啟動失敗:', error);
		process.exit(1);
	}
}

main();
