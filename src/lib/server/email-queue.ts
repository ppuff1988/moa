/**
 * Email Queue 郵件隊列服務
 * 使用 pg-boss 管理郵件發送隊列
 */
import PgBoss from 'pg-boss';

// 郵件工作類型
export const EMAIL_QUEUE_NAME = 'send-email';

// 郵件任務資料結構
export interface EmailJob {
	to: string;
	subject: string;
	html: string;
	text?: string;
}

/** 各狀態的任務數量，名稱與 pg-boss 的 job state 一致 */
export interface QueueStatus {
	/** 等待寄送 */
	created: number;
	/** 寄送失敗，等待自動重試 */
	retry: number;
	active: number;
	completed: number;
	cancelled: number;
	/** 已用完重試次數 */
	failed: number;
	total: number;
}

/** 等待進行中郵件完成的時間。容器的 stop_grace_period 與部署的 stop --timeout 必須更長。 */
export const QUEUE_STOP_TIMEOUT_MS = 30_000;

/** 待寄郵件最多保留 48 小時 */
const RETENTION_SECONDS = 172_800;

let queuePromise: Promise<PgBoss> | null = null;
let stopPromise: Promise<void> | null = null;
let signalHandlersRegistered = false;

/**
 * 手動處理環境變數替換
 */
function resolveEnvironmentVariables(str: string | undefined): string {
	if (!str) return '';
	return str.replace(/\$\{([^}]+)}/g, (match, varName) => {
		return process.env[varName] || match;
	});
}

/** 啟動失敗時關閉已開啟的連線；pg-boss 的 stop() 對尚未完成啟動的實例不會有動作。 */
async function discardQueue(boss: PgBoss): Promise<void> {
	try {
		await boss.stop({ graceful: false });
		const db = boss.getDb() as { opened?: boolean; close?: () => Promise<void> };
		if (db.opened) await db.close?.();
	} catch (error) {
		console.error('❌ 清理未完成啟動的郵件隊列時出錯:', error);
	}
}

async function startQueue(): Promise<PgBoss> {
	const databaseUrl = resolveEnvironmentVariables(process.env.DATABASE_URL);

	if (!databaseUrl || databaseUrl.includes('dummy')) {
		throw new Error('DATABASE_URL 未正確配置');
	}

	console.log('📬 初始化郵件隊列服務 (pg-boss)...');

	const boss = new PgBoss({
		connectionString: databaseUrl,
		// 監控選項
		monitorIntervalSeconds: 60
	});
	// 沒有監聽 error 時，背景維護的暫時性錯誤會讓整個程序結束
	boss.on('error', (error) => console.error('❌ 郵件隊列錯誤:', error));

	try {
		await boss.start();
		await boss.createQueue(EMAIL_QUEUE_NAME, {
			retryLimit: 5, // 最多重試 5 次
			retryDelay: 60, // 初始重試延遲 60 秒
			retryBackoff: true, // 啟用指數退避（每次重試延遲翻倍）
			expireInSeconds: 7200, // 2小時後過期
			retentionSeconds: RETENTION_SECONDS
		});
	} catch (error) {
		await discardQueue(boss);
		throw error;
	}

	console.log('✅ 郵件隊列服務啟動成功');
	return boss;
}

function registerSignalHandlers(): void {
	if (signalHandlersRegistered) return;
	signalHandlersRegistered = true;

	const stop = () => {
		stopEmailQueue().catch((error) => console.error('❌ 停止郵件隊列服務時出錯:', error));
	};
	process.on('SIGTERM', stop);
	process.on('SIGINT', stop);
}

/**
 * 獲取 pg-boss 實例。
 * 同時呼叫會等待同一次初始化；完全就緒後才回傳，失敗則釋放，讓下次呼叫重新嘗試。
 */
export function getEmailQueue(): Promise<PgBoss> {
	if (!queuePromise) {
		registerSignalHandlers();
		const starting = startQueue().catch((error) => {
			console.error('❌ 郵件隊列服務初始化失敗:', error);
			if (queuePromise === starting) queuePromise = null;
			throw error;
		});
		queuePromise = starting;
	}
	return queuePromise;
}

/**
 * 將郵件加入隊列
 */
export async function queueEmail(emailData: EmailJob): Promise<string | null> {
	try {
		// 在測試環境中，不使用隊列
		if (process.env.NODE_ENV === 'test') {
			// 靜默模式：不輸出日誌
			return 'test-job-id';
		}

		const queue = await getEmailQueue();
		const jobId = await queue.send(EMAIL_QUEUE_NAME, emailData, {
			retryLimit: 5, // 最多重試 5 次
			retryDelay: 60, // 初始重試延遲 60 秒
			retryBackoff: true, // 指數退避：60s, 120s, 240s, 480s, 960s
			expireInSeconds: 7200 // 2小時後過期
		});

		console.log('✅ 郵件已加入隊列:', jobId, '收件者:', emailData.to);
		return jobId;
	} catch (error) {
		console.error('❌郵件加入隊列失敗:', error);
		return null;
	}
}

/**
 * 批量將郵件加入隊列
 */
export async function queueEmailBatch(emails: EmailJob[]): Promise<void> {
	try {
		const queue = await getEmailQueue();

		const jobs = emails.map((email) => ({
			name: EMAIL_QUEUE_NAME,
			data: email
		}));

		await queue.insert(EMAIL_QUEUE_NAME, jobs);
		console.log(`✅ ${emails.length} 封郵件已批量加入隊列`);
	} catch (error) {
		console.error('❌ 批量郵件加入隊列失敗:', error);
		throw error;
	}
}

/** 查詢本隊列的任務。pg-boss 沒有提供依狀態計數或批次處理的介面，因此直接使用它的資料表。 */
async function queryJobs(sql: string, values: unknown[] = []) {
	const queue = await getEmailQueue();
	const result = await queue.getDb().executeSql(sql, [EMAIL_QUEUE_NAME, ...values]);
	// 連線關閉後 executeSql 不會拋錯，而是沒有回傳值
	if (!result) throw new Error('郵件隊列的資料庫連線已關閉');
	return result.rows;
}

/**
 * 獲取隊列狀態。無法取得時會拋出錯誤，不以 0 代替。
 */
export async function getQueueStatus(): Promise<QueueStatus> {
	const rows: { state: Exclude<keyof QueueStatus, 'total'>; count: number }[] = await queryJobs(
		'SELECT state, count(*)::int AS count FROM pgboss.job WHERE name = $1 GROUP BY state'
	);

	const status: QueueStatus = {
		created: 0,
		retry: 0,
		active: 0,
		completed: 0,
		cancelled: 0,
		failed: 0,
		total: 0
	};
	for (const { state, count } of rows) {
		status[state] = count;
		status.total += count;
	}
	return status;
}

/**
 * 讓失敗的任務再寄送一次，沿用原本的任務，回傳實際筆數。
 * 不用 pg-boss 的 retry()：它保留原本的期限，較舊的任務可能在寄出前就被清除。
 */
export async function retryFailedJobs(): Promise<number> {
	const rows = await queryJobs(
		`UPDATE pgboss.job
		 SET state = 'retry',
			retry_limit = retry_count + 1,
			start_after = now(),
			completed_on = NULL,
			keep_until = GREATEST(keep_until, now() + $2::int * interval '1 second')
		 WHERE name = $1 AND state = 'failed'
		 RETURNING id`,
		[RETENTION_SECONDS]
	);
	return rows.length;
}

/**
 * 刪除失敗紀錄，回傳實際筆數。待寄、處理中及其他狀態的任務不受影響。
 */
export async function clearFailedJobs(): Promise<number> {
	const rows = await queryJobs(
		"DELETE FROM pgboss.job WHERE name = $1 AND state = 'failed' RETURNING id"
	);
	return rows.length;
}

/**
 * 取消尚未寄出的任務（created、retry），回傳實際筆數。處理中的任務不受影響。
 */
export async function cancelPendingJobs(): Promise<number> {
	const rows = await queryJobs(
		`UPDATE pgboss.job SET state = 'cancelled', completed_on = now()
		 WHERE name = $1 AND state IN ('created', 'retry') RETURNING id`
	);
	return rows.length;
}

/**
 * 停止郵件隊列服務：停止取件，等進行中的任務完成後關閉連線。
 * 重複呼叫（例如信號處理與 Worker 關機流程）會等待同一次停止。
 */
export function stopEmailQueue(): Promise<void> {
	if (stopPromise) return stopPromise;
	if (!queuePromise) return Promise.resolve();

	const starting = queuePromise;
	stopPromise = (async () => {
		const boss = await starting.catch(() => null);
		if (!boss) return;
		console.log('🛑 正在停止郵件隊列服務...');
		await boss.stop({ timeout: QUEUE_STOP_TIMEOUT_MS });
		console.log('✅ 郵件隊列服務已停止');
	})().finally(() => {
		if (queuePromise === starting) queuePromise = null;
		stopPromise = null;
	});
	return stopPromise;
}
