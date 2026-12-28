/**
 * Email Worker 郵件工作處理器
 * 從 pg-boss 隊列中取出郵件任務並發送
 */
import { getEmailQueue, stopEmailQueue, EMAIL_QUEUE_NAME, type EmailJob } from './email-queue';
import { sendEmail } from './email';
import type PgBoss from 'pg-boss';

let isWorkerRunning = false;

/**
 * 郵件處理 Handler。拋出錯誤時，pg-boss 會依設定重試該封郵件。
 */
async function handleEmailJob([job]: PgBoss.Job<EmailJob>[]): Promise<void> {
	const { to, subject, html, text } = job.data;

	console.log(`📮 處理郵件任務 [${job.id}]: 發送給 ${to}`);

	const success = await sendEmail({ to, subject, html, text });
	if (!success) {
		console.error(`❌ 郵件任務 [${job.id}] 處理失敗`);
		throw new Error('郵件發送失敗');
	}

	console.log(`✅ 郵件任務 [${job.id}] 處理成功`);
}

/**
 * 啟動郵件 Worker
 */
export async function startEmailWorker(): Promise<void> {
	if (isWorkerRunning) {
		console.log('⚠️ 郵件 Worker 已經在運行中');
		return;
	}

	console.log('🚀 啟動郵件 Worker...');

	const queue = await getEmailQueue();
	await queue.work<EmailJob>(
		EMAIL_QUEUE_NAME,
		{
			// pg-boss 以批次為單位標記成功或失敗；一次一封，失敗才不會讓已寄出的郵件重寄
			batchSize: 1,
			pollingIntervalSeconds: 1
		},
		handleEmailJob
	);

	isWorkerRunning = true;
	console.log('✅ 郵件 Worker 啟動成功');
}

/**
 * 停止郵件 Worker：停止取件，等進行中的郵件完成後關閉隊列
 */
export async function stopEmailWorker(): Promise<void> {
	isWorkerRunning = false;
	await stopEmailQueue();
}

/**
 * 檢查 Worker 是否正在運行
 */
export function isEmailWorkerRunning(): boolean {
	return isWorkerRunning;
}
