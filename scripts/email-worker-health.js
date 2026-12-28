/**
 * Email Worker 健康檢查。
 * Worker 註冊消費者後，每次成功查詢隊列就更新心跳檔；容器的 HEALTHCHECK 執行本檔確認心跳是最近的。
 */
import { rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const HEARTBEAT_INTERVAL_MS = 10_000;
const HEARTBEAT_MAX_AGE_MS = 45_000;

export function heartbeatFile() {
	return process.env.EMAIL_WORKER_HEARTBEAT_FILE || join(tmpdir(), 'moa-email-worker-heartbeat');
}

export function writeHeartbeat() {
	writeFileSync(heartbeatFile(), new Date().toISOString());
}

/** 容器重新啟動會保留檔案系統，啟動與關機時都要清除，避免沿用上一次的心跳。 */
export function clearHeartbeat() {
	rmSync(heartbeatFile(), { force: true });
}

export function isHeartbeatFresh(now = Date.now()) {
	try {
		return now - statSync(heartbeatFile()).mtimeMs < HEARTBEAT_MAX_AGE_MS;
	} catch {
		return false;
	}
}

if (import.meta.main) {
	process.exit(isHeartbeatFresh() ? 0 : 1);
}
