import { describe, expect, it } from 'vitest';
import { applyNoteChange, emptyNote, parseNotePatch, roundClaim } from './discussion';

describe('private note input', () => {
	const base = { round: 1, subjectPlayerId: 7, expectedVersion: 0 };
	it('starts with an undecided private alignment', () => {
		expect(emptyNote(7)).toHaveProperty('alignment', 'unknown');
	});
	it.each(['good', 'unknown', 'bad'])('records %s without changing other notes', (value) => {
		const patch = parseNotePatch({ ...base, change: { field: 'alignment', value } });
		const note = { ...emptyNote(7), memo: '保留', artifactClaims: { 10: 'fake' as const } };
		const updated = applyNoteChange(note, patch.change);
		expect(updated).toEqual({ ...note, alignment: value });
		expect(applyNoteChange(updated, { field: 'claimedAttacked', value: true })).toMatchObject({
			alignment: value,
			memo: '保留',
			artifactClaims: {},
			claimedAttacked: true
		});
	});
	it('猜角色時一併判斷陣營，改判後取消不相符的角色', () => {
		const guess = (value: unknown) =>
			parseNotePatch({ ...base, change: { field: 'roleGuess', value } }).change;
		const note = applyNoteChange({ ...emptyNote(7), memo: '保留' }, guess('老朝奉'));
		expect(note).toMatchObject({ roleGuess: '老朝奉', alignment: 'bad', memo: '保留' });
		expect(applyNoteChange(note, { field: 'alignment', value: 'bad' }).roleGuess).toBe('老朝奉');
		for (const value of ['good', 'unknown'] as const)
			expect(applyNoteChange(note, { field: 'alignment', value })).toMatchObject({
				alignment: value,
				roleGuess: null
			});
		// 只取消角色時保留陣營判斷
		expect(applyNoteChange(note, guess(null))).toMatchObject({ alignment: 'bad', roleGuess: null });
		for (const value of ['姬云浮', '路人', '', 1, ['許愿']]) expect(() => guess(value)).toThrow();
	});
	it('replaces a round attack statement when recording a new artifact claim', () => {
		const patch = parseNotePatch({
			...base,
			change: { field: 'artifact', artifactId: 10, value: 'fake' }
		});
		const note = {
			...emptyNote(7),
			subjectPlayerId: 7,
			version: 0,
			memo: '',
			claimedAttacked: true,
			artifactClaims: {}
		};
		expect(applyNoteChange(note, patch.change)).toMatchObject({
			artifactClaims: { 10: 'fake' },
			claimedAttacked: false
		});
	});
	it('clears only the selected claim', () => {
		const note = {
			...emptyNote(7),
			subjectPlayerId: 7,
			version: 0,
			memo: '保留',
			claimedAttacked: false,
			artifactClaims: { 10: 'fake' as const, 11: 'unable' as const }
		};
		expect(applyNoteChange(note, { field: 'artifact', artifactId: 10, value: null })).toMatchObject(
			{ memo: '保留', claimedAttacked: false, artifactClaims: { 11: 'unable' } }
		);
	});
	it('marks the whole round attacked and removes incompatible artifact claims', () => {
		const note = {
			...emptyNote(7),
			subjectPlayerId: 7,
			version: 2,
			memo: '保留備註',
			claimedAttacked: false,
			artifactClaims: { 10: 'fake' as const, 11: 'genuine' as const }
		};
		expect(applyNoteChange(note, { field: 'claimedAttacked', value: true })).toEqual({
			...note,
			artifactClaims: {},
			claimedAttacked: true
		});
	});
	it('整輪的被攻擊與無法鑑定擇一，記錄獸首後取消', () => {
		const change = (field: string, value: unknown) =>
			parseNotePatch({ ...base, change: { field, value } }).change;
		const start = { ...emptyNote(7), memo: '保留', artifactClaims: { 10: 'fake' as const } };
		const unable = applyNoteChange(start, change('claimedUnable', true));
		expect(unable).toMatchObject({ claimedUnable: true, artifactClaims: {}, memo: '保留' });
		expect(roundClaim(unable)).toBe('unable');

		const attacked = applyNoteChange(unable, change('claimedAttacked', true));
		expect(attacked).toMatchObject({ claimedAttacked: true, claimedUnable: false });
		expect(roundClaim(applyNoteChange(unable, change('claimedUnable', false)))).toBeNull();
		expect(
			applyNoteChange(unable, { field: 'artifact', artifactId: 11, value: 'genuine' })
		).toMatchObject({ claimedUnable: false, artifactClaims: { 11: 'genuine' } });
	});
	it.each([
		{ ownerPlayerId: 3 },
		{ round: 4 },
		{ subjectPlayerId: -1 },
		{ expectedVersion: 1.5 },
		{ change: { field: 'memo', value: '字'.repeat(501) } },
		{ change: { field: 'artifact', artifactId: 1, value: 'truth' } },
		{ change: { field: 'artifact', artifactId: 1, value: ['fake'] } },
		{ change: { field: 'claimedAttacked', value: 'true' } },
		{ change: { field: 'claimedUnable', value: 1 } },
		{ change: { field: 'alignment', value: 'evil' } },
		{ change: { field: 'alignment', value: null } },
		{ change: { field: 'alignment', value: ['good'] } },
		{ change: { field: 'alignment', value: 'good', ownerPlayerId: 3 } },
		{ change: { field: 'memo', value: 'a', hidden: 1 } }
	])('rejects invalid or extra data %j', (override) => {
		expect(() =>
			parseNotePatch({ ...base, change: { field: 'memo', value: '合法' }, ...override })
		).toThrow();
	});
});
