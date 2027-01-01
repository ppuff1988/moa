import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';

it('即時房間狀態在通用 API 快取規則之前以 NetworkOnly 排除', async () => {
	const source = await readFile(resolve(process.cwd(), 'vite.config.ts'), 'utf8');
	const rules = [...source.matchAll(/urlPattern: \/(.+)\/i?,\s*handler: '(\w+)'/g)].map(
		([, pattern, handler]) => ({ pattern: new RegExp(pattern), handler })
	);
	const handlerFor = (path: string) =>
		rules.find(({ pattern }) => pattern.test(`https://example.com${path}`))?.handler;

	for (const path of [
		'/api/room/123456',
		'/api/room/123456/round-status',
		'/api/room/123456/players',
		'/api/room/123456/final-result',
		'/api/room/123456/discussion?round=1',
		'/api/room/123456/discussion-notes?round=1',
		'/api/room/123456/seating',
		'/api/user/current-game',
		'/api/user/games',
		'/api/user/games?before=1',
		'/api/user/games/1'
	]) {
		expect(handlerFor(path), path).toBe('NetworkOnly');
	}
	expect(handlerFor('/api/roles')).toBe('NetworkFirst');
});
