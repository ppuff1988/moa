import { describe, expect, it } from 'vitest';

import { LOCALES } from '$lib/i18n/locale';
import {
	formatUpdateDate,
	hasUnseenUpdate,
	latestUpdate,
	seenUpdateCookie,
	updates
} from '../updates';

function versionNumber(version: string): number {
	const [major, minor, patch] = version.split('.').map(Number);
	return major * 1_000_000 + minor * 1_000 + patch;
}

describe('更新公告內容', () => {
	it('版本格式正確，且由新到舊排列、不重複', () => {
		for (const { version } of updates) expect(version).toMatch(/^\d+\.\d+\.\d+$/);

		const versions = updates.map(({ version }) => versionNumber(version));
		expect(versions).toEqual([...new Set(versions)].sort((a, b) => b - a));
	});

	it('日期有效，且由新到舊排列', () => {
		const dates = updates.map(({ date }) => date);
		for (const date of dates) {
			expect(new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10)).toBe(date);
		}
		expect(dates).toEqual([...dates].sort().reverse());
	});

	it.each(LOCALES)('%s 的每一筆更新都有相同數量的內容', (locale) => {
		for (const { version, items } of updates) {
			expect(items[locale], version).toHaveLength(items['zh-TW'].length);
			expect(items[locale].length, version).toBeGreaterThan(0);
			for (const item of items[locale]) expect(item.trim(), version).not.toBe('');
		}
	});
});

describe('已看過的公告', () => {
	it('沒看過或只看過舊版本時顯示', () => {
		expect(hasUnseenUpdate(undefined)).toBe(true);
		expect(hasUnseenUpdate('0.0.1')).toBe(true);
		expect(hasUnseenUpdate(latestUpdate.version)).toBe(false);
	});

	it('cookie 記錄目前最新版本，HTTPS 時加上 secure', () => {
		expect(seenUpdateCookie(false)).toContain(`moa_seen_update=${latestUpdate.version}; path=/`);
		expect(seenUpdateCookie(false)).not.toContain('secure');
		expect(seenUpdateCookie(true)).toContain('; secure');
	});
});

it('日期不受時區影響', () => {
	expect(formatUpdateDate('2026-12-27', 'zh-TW')).toBe('2026年12月27日');
	expect(formatUpdateDate('2026-12-27', 'zh-CN')).toBe('2026年12月27日');
	expect(formatUpdateDate('2026-12-27', 'en')).toBe('December 27, 2026');
});
