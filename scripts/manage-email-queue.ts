/**
 * Email Queue 管理工具
 * 用於管理和監控郵件隊列；執行失敗時以非 0 退出碼結束。
 *
 * 使用方式見 showHelp()，或執行 npm run queue:status／retry／clear／cancel／test
 */
import {
	cancelPendingJobs,
	clearFailedJobs,
	getQueueStatus,
	queueEmail,
	retryFailedJobs,
	stopEmailQueue
} from '../src/lib/server/email-queue';
import dotenvFlow from 'dotenv-flow';

// 載入環境變數
dotenvFlow.config({
	node_env: process.env.NODE_ENV || 'development',
	default_node_env: 'development',
	path: process.cwd()
});

const [command = 'help', ...args] = process.argv.slice(2);

async function showStatus() {
	const status = await getQueueStatus();

	console.log('📊 郵件隊列狀態:');
	console.log('=====================================');
	console.log(`待處理 (created):   ${status.created}`);
	console.log(`等待重試 (retry):   ${status.retry}`);
	console.log(`處理中 (active):    ${status.active}`);
	console.log(`已完成 (completed): ${status.completed}`);
	console.log(`已取消 (cancelled): ${status.cancelled}`);
	console.log(`失敗 (failed):      ${status.failed}`);
	console.log(`總計:               ${status.total}`);
	console.log('=====================================\n');
	return status;
}

async function retryFailed() {
	const count = await retryFailedJobs();
	console.log(`✅ 已將 ${count} 個失敗的任務排回隊列，每個會再寄送一次`);
}

async function clearFailed() {
	const { failed } = await showStatus();
	if (args.includes('--dry-run')) {
		console.log(`🔎 預覽：會刪除 ${failed} 筆失敗 (failed) 紀錄，尚未變更任何資料`);
		return;
	}
	const count = await clearFailedJobs();
	console.log(`✅ 已刪除 ${count} 筆失敗 (failed) 紀錄，待寄的郵件不受影響`);
}

async function cancelPending() {
	const { created, retry } = await showStatus();
	if (!args.includes('--yes')) {
		console.log(`🔎 預覽：會取消 ${created + retry} 封尚未寄出的郵件 (created、retry)，尚未變更`);
		console.log('   取消後收件者不會收到這些郵件。確定要執行請加上 --yes：');
		console.log('   npm run queue:cancel -- --yes');
		return;
	}
	const count = await cancelPendingJobs();
	console.log(`✅ 已取消 ${count} 封尚未寄出的郵件`);
}

async function sendTestEmail() {
	const to = args[0] || 'test@example.com';
	const sentAt = new Date().toLocaleString('zh-TW');
	const jobId = await queueEmail({
		to,
		subject: '測試郵件 - 古董局中局',
		html: `
			<h1>測試郵件</h1>
			<p>這是一封來自古董局中局郵件隊列系統的測試郵件。</p>
			<p>發送時間: ${sentAt}</p>
		`,
		text: `測試郵件\n\n這是一封來自古董局中局郵件隊列系統的測試郵件。\n\n發送時間: ${sentAt}`
	});
	if (!jobId) throw new Error('測試郵件加入隊列失敗');

	console.log(`✅ 測試郵件已加入隊列`);
	console.log(`任務 ID: ${jobId}`);
	console.log(`收件者: ${to}`);
}

function showHelp() {
	console.log('📬 郵件隊列管理工具');
	console.log('=====================================');
	console.log('npm run queue:status             查看各狀態的任務數量');
	console.log('npm run queue:retry              將失敗 (failed) 的任務再寄送一次');
	console.log('npm run queue:clear              刪除失敗 (failed) 紀錄，不影響待寄郵件');
	console.log('npm run queue:clear -- --dry-run 只預覽會刪除的筆數');
	console.log('npm run queue:cancel             預覽會取消的待寄郵件 (created、retry)');
	console.log('npm run queue:cancel -- --yes    取消待寄郵件');
	console.log('npm run queue:test [email]       發送測試郵件');
	console.log('=====================================');
}

const commands: Record<string, () => unknown> = {
	status: showStatus,
	retry: retryFailed,
	clear: clearFailed,
	cancel: cancelPending,
	test: sendTestEmail,
	help: showHelp
};

async function main() {
	let exitCode = 0;
	try {
		if (!Object.hasOwn(commands, command)) {
			showHelp();
			throw new Error(`沒有這個指令: ${command}`);
		}
		await commands[command]();
	} catch (error) {
		console.error('❌ 執行失敗:', error);
		exitCode = 1;
	}

	try {
		await stopEmailQueue();
	} catch (error) {
		console.error('❌ 關閉隊列時出錯:', error);
		exitCode = 1;
	}
	process.exit(exitCode);
}

main();
