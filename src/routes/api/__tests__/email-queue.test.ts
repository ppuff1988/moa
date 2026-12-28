import { spawn, type ChildProcess } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { createServer, type Server } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import postgres from 'postgres';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { sendEmail } from '$lib/server/email';
import {
	cancelPendingJobs,
	clearFailedJobs,
	EMAIL_QUEUE_NAME,
	getEmailQueue,
	getQueueStatus,
	retryFailedJobs,
	stopEmailQueue
} from '$lib/server/email-queue';
import { startEmailWorker, stopEmailWorker } from '$lib/server/email-worker';

vi.mock('$lib/server/email', () => ({ sendEmail: vi.fn() }));

/** 使用專屬的暫時資料庫，不碰測試資料庫裡既有的郵件任務。 */
const originalUrl = process.env.DATABASE_URL!;
const databaseName = `moa_email_queue_${randomUUID().replaceAll('-', '')}`;
const queueUrl = new URL(originalUrl);
queueUrl.pathname = `/${databaseName}`;

const admin = postgres(originalUrl, { max: 1, onnotice: () => {} });
let sql: postgres.Sql;

const STATES = ['created', 'retry', 'active', 'completed', 'cancelled', 'failed'] as const;

async function addJob(state: string, to = `${state}@example.com`): Promise<string> {
	const [{ id }] = await sql`
		INSERT INTO pgboss.job (name, data, state, retry_limit, retry_count, started_on, completed_on, keep_until)
		VALUES (
			${EMAIL_QUEUE_NAME},
			${sql.json({ to, subject: 'test', html: '<p>test</p>' })},
			${state}::pgboss.job_state,
			5,
			${state === 'failed' ? 5 : 0},
			${['created'].includes(state) ? null : new Date()},
			${['completed', 'cancelled', 'failed'].includes(state) ? new Date() : null},
			now() - interval '1 hour'
		)
		RETURNING id`;
	return id;
}

beforeAll(async () => {
	await admin.unsafe(`CREATE DATABASE ${databaseName}`);
	process.env.DATABASE_URL = queueUrl.href;
	sql = postgres(queueUrl.href, { max: 2, onnotice: () => {} });
	await getEmailQueue();
});

afterAll(async () => {
	await stopEmailQueue();
	process.env.DATABASE_URL = originalUrl;
	await sql?.end();
	await admin.unsafe(`DROP DATABASE IF EXISTS ${databaseName} WITH (FORCE)`);
	await admin.end();
});

beforeEach(async () => {
	await sql`DELETE FROM pgboss.job WHERE name = ${EMAIL_QUEUE_NAME}`;
	vi.mocked(sendEmail).mockReset().mockResolvedValue(true);
});

describe('佇列管理', () => {
	beforeEach(async () => {
		for (const state of STATES) await addJob(state);
	});

	it('回報各狀態的實際數量', async () => {
		await addJob('failed');

		expect(await getQueueStatus()).toEqual({
			created: 1,
			retry: 1,
			active: 1,
			completed: 1,
			cancelled: 1,
			failed: 2,
			total: 7
		});
	});

	it('清除失敗紀錄時不刪除待寄郵件，重複執行回報 0', async () => {
		expect(await clearFailedJobs()).toBe(1);
		expect(await getQueueStatus()).toMatchObject({
			created: 1,
			retry: 1,
			active: 1,
			completed: 1,
			cancelled: 1,
			failed: 0
		});
		expect(await clearFailedJobs()).toBe(0);
	});

	it('取消待寄郵件只影響 created 與 retry', async () => {
		expect(await cancelPendingJobs()).toBe(2);
		expect(await getQueueStatus()).toMatchObject({
			created: 0,
			retry: 0,
			active: 1,
			completed: 1,
			cancelled: 3,
			failed: 1
		});
	});

	it('重試沿用原任務，且不會因原本的期限已過而被清除', async () => {
		const [{ id }] = await sql`SELECT id FROM pgboss.job WHERE state = 'failed'`;

		expect(await retryFailedJobs()).toBe(1);

		const [job] = await sql`
			SELECT state, retry_limit - retry_count AS attempts, completed_on, keep_until > now() AS kept
			FROM pgboss.job WHERE id = ${id}`;
		expect(job).toEqual({ state: 'retry', attempts: 1, completed_on: null, kept: true });
		expect(await retryFailedJobs()).toBe(0);
	});
});

describe('佇列初始化', () => {
	afterEach(() => {
		process.env.DATABASE_URL = queueUrl.href;
	});

	it('同時呼叫取得同一個已就緒的實例', async () => {
		await stopEmailQueue();

		const queues = await Promise.all([getEmailQueue(), getEmailQueue(), getEmailQueue()]);

		expect(new Set(queues).size).toBe(1);
		expect(await queues[0].getQueue(EMAIL_QUEUE_NAME)).not.toBeNull();
	});

	it('初始化失敗時所有呼叫者都收到錯誤，恢復後可重新初始化', async () => {
		await stopEmailQueue();
		const unreachable = new URL(queueUrl);
		unreachable.port = '1';
		process.env.DATABASE_URL = unreachable.href;

		const results = await Promise.allSettled([getEmailQueue(), getEmailQueue()]);
		expect(results.map(({ status }) => status)).toEqual(['rejected', 'rejected']);
		await expect(getQueueStatus()).rejects.toThrow();

		process.env.DATABASE_URL = queueUrl.href;
		expect((await getQueueStatus()).total).toBe(0);
	});
});

describe('Worker 寄送', () => {
	afterEach(() => stopEmailWorker());

	it('其中一封持續失敗時，其他郵件各寄一次且標為完成', async () => {
		const recipients = [1, 2, 3, 4, 5].map((n) => `user${n}@example.com`);
		vi.mocked(sendEmail).mockImplementation(async ({ to }) => to !== recipients[1]);
		const queue = await getEmailQueue();
		for (const to of recipients) {
			await queue.send(
				EMAIL_QUEUE_NAME,
				{ to, subject: 'test', html: '' },
				{ retryLimit: 1, retryDelay: 0, retryBackoff: false }
			);
		}

		await startEmailWorker();
		await vi.waitFor(
			async () => expect(await getQueueStatus()).toMatchObject({ completed: 4, failed: 1 }),
			{ timeout: 20_000, interval: 250 }
		);

		const sent = vi.mocked(sendEmail).mock.calls.map(([{ to }]) => to);
		expect(recipients.map((to) => sent.filter((value) => value === to).length)).toEqual([
			1, 2, 1, 1, 1
		]);
	}, 30_000);
});

/** 只在本機接收的 SMTP 替身，不會寄出任何郵件。 */
function createFakeSmtp(replyDelayMs: number) {
	const received: string[] = [];
	const server: Server = createServer((socket) => {
		let readingData = false;
		let buffer = '';
		socket.on('error', () => {});
		socket.write('220 fake ESMTP\r\n');
		socket.on('data', (chunk) => {
			buffer += chunk;
			while (true) {
				const end = buffer.indexOf(readingData ? '\r\n.\r\n' : '\r\n');
				if (end === -1) return;
				const text = buffer.slice(0, end);
				buffer = buffer.slice(end + (readingData ? 5 : 2));
				if (readingData) {
					readingData = false;
					received.push(text);
					setTimeout(() => socket.write('250 queued\r\n'), replyDelayMs);
				} else if (/^EHLO/i.test(text)) socket.write('250-fake\r\n250 AUTH PLAIN\r\n');
				else if (/^AUTH/i.test(text)) socket.write('235 ok\r\n');
				else if (/^DATA/i.test(text)) {
					readingData = true;
					socket.write('354 go\r\n');
				} else if (/^QUIT/i.test(text)) socket.end('221 bye\r\n');
				else socket.write('250 ok\r\n');
			}
		});
	});
	return { received, server };
}

describe('獨立程序', () => {
	const directory = mkdtempSync(join(tmpdir(), 'moa-email-worker-'));
	const heartbeat = join(directory, 'heartbeat');
	const processes: ChildProcess[] = [];

	function run(args: string[], env: Record<string, string> = {}) {
		const child = spawn(process.execPath, args, {
			env: {
				...process.env,
				NODE_ENV: 'production',
				DATABASE_URL: queueUrl.href,
				EMAIL_WORKER_HEARTBEAT_FILE: heartbeat,
				...env
			}
		});
		processes.push(child);
		let output = '';
		child.stdout.on('data', (chunk) => (output += chunk));
		child.stderr.on('data', (chunk) => (output += chunk));
		const exited = once(child, 'exit').then(([code]) => code as number | null);
		return { child, exited, output: () => output };
	}

	afterAll(() => {
		for (const child of processes) if (child.exitCode === null) child.kill('SIGKILL');
		rmSync(directory, { recursive: true, force: true });
	});

	it('寄送途中收到停止信號時，寄完這封、保留其他待寄郵件後正常結束', async () => {
		const smtp = createFakeSmtp(2_000);
		smtp.server.listen(0, '127.0.0.1');
		await once(smtp.server, 'listening');
		const { port } = smtp.server.address() as { port: number };
		const first = await addJob('created');
		const second = await addJob('created');

		try {
			const worker = run(['--import', 'tsx', 'scripts/email-worker.ts'], {
				SMTP_HOST: '127.0.0.1',
				SMTP_PORT: String(port),
				SMTP_SECURE: 'false',
				SMTP_USER: 'fake@example.com',
				SMTP_PASSWORD: 'fake',
				SMTP_FROM_EMAIL: 'fake@example.com'
			});
			await vi.waitFor(() => expect(smtp.received, worker.output()).toHaveLength(1), {
				timeout: 20_000
			});
			await vi.waitFor(() => expect(existsSync(heartbeat)).toBe(true), { timeout: 5_000 });
			expect(await run(['scripts/email-worker-health.js']).exited).toBe(0);

			worker.child.kill('SIGTERM');
			expect(await worker.exited, worker.output()).toBe(0);

			expect(smtp.received).toHaveLength(1);
			const jobs = await sql`SELECT id, state FROM pgboss.job WHERE name = ${EMAIL_QUEUE_NAME}`;
			const states = Object.fromEntries(jobs.map(({ id, state }) => [id, state]));
			expect(states).toEqual({ [first]: 'completed', [second]: 'created' });
			expect(await run(['scripts/email-worker-health.js']).exited).toBe(1);
		} finally {
			smtp.server.close();
		}
	}, 60_000);

	it('管理指令預設只預覽取消，查詢失敗時以非 0 結束', async () => {
		await addJob('created');
		const manage = (args: string[], env?: Record<string, string>) =>
			run(['--import', 'tsx', 'scripts/manage-email-queue.ts', ...args], env);

		const preview = manage(['cancel']);
		expect(await preview.exited, preview.output()).toBe(0);
		expect(preview.output()).toContain('會取消 1 封');
		expect((await getQueueStatus()).created).toBe(1);

		const confirmed = manage(['cancel', '--yes']);
		expect(await confirmed.exited, confirmed.output()).toBe(0);
		expect((await getQueueStatus()).cancelled).toBe(1);

		const unreachable = new URL(queueUrl);
		unreachable.port = '1';
		expect(await manage(['status'], { DATABASE_URL: unreachable.href }).exited).toBe(1);
	}, 60_000);
});
