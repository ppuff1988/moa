import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { promisify } from 'node:util';
import postgres from 'postgres';
import { afterAll, describe, expect, it } from 'vitest';

const run = promisify(execFile);
const testUrl = process.env.DATABASE_URL!;
const admin = postgres(testUrl, { max: 1, onnotice: () => {} });
const databases: string[] = [];

/** 重置會刪除所有資料，因此只在這裡建立的暫時資料庫執行。 */
async function createDatabase(): Promise<string> {
	const name = `moa_schema_${randomUUID().replaceAll('-', '')}`;
	await admin.unsafe(`CREATE DATABASE ${name}`);
	databases.push(name);
	const url = new URL(testUrl);
	url.pathname = `/${name}`;
	return url.href;
}

async function initialize(url: string): Promise<void> {
	const sql = postgres(url, { max: 1, onnotice: () => {} });
	await sql.unsafe(await readFile('migrations/init_database.sql', 'utf8'));
	await sql.end();
}

const runScript = (script: string, url: string) =>
	run(process.execPath, [script], { env: { ...process.env, DATABASE_URL: url } });

/** 欄位、索引與約束，不含欄位順序。 */
async function readSchema(url: string) {
	const sql = postgres(url, { max: 1, onnotice: () => {} });
	try {
		const columns = await sql`
			SELECT table_name, column_name, data_type, is_nullable, column_default
			FROM information_schema.columns WHERE table_schema = 'public'
			AND table_name <> 'schema_migrations' ORDER BY 1, 2`;
		const indexes = await sql`
			SELECT indexname, indexdef FROM pg_indexes WHERE schemaname = 'public'
			AND tablename <> 'schema_migrations' ORDER BY 1`;
		const constraints = await sql`
			SELECT conrelid::regclass::text AS table_name, conname, pg_get_constraintdef(oid) AS definition
			FROM pg_constraint WHERE connamespace = 'public'::regnamespace
			AND conrelid <> coalesce(to_regclass('public.schema_migrations'), 0) ORDER BY 1, 2`;
		return { columns: [...columns], indexes: [...indexes], constraints: [...constraints] };
	} finally {
		await sql.end();
	}
}

afterAll(async () => {
	for (const name of databases) {
		await admin.unsafe(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
	}
	await admin.end();
});

describe('資料庫結構', () => {
	it('全新初始化、套用 migration 與重置後的結構都相同', async () => {
		const url = await createDatabase();
		await initialize(url);
		const initialized = await readSchema(url);

		await runScript('scripts/run-migrations.js', url);
		const migrated = await readSchema(url);
		expect(initialized).toEqual(migrated);

		await runScript('scripts/reset-database.js', url);
		expect(await readSchema(url)).toEqual(migrated);

		expect(migrated.indexes.map(({ indexname }) => indexname)).toEqual(
			expect.arrayContaining(['games_finished_score_idx', 'game_players_game_user_id_idx'])
		);
	}, 60_000);

	it('重新初始化後會重新套用所有 migration', async () => {
		const url = await createDatabase();
		await initialize(url);
		await runScript('scripts/run-migrations.js', url);
		await initialize(url);

		const { stdout } = await runScript('scripts/run-migrations.js', url);

		expect(stdout).not.toContain('跳過已執行');
	}, 60_000);
});
