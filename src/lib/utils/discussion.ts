import type {
	DiscussionNote,
	NoteChange,
	NotePatch,
	PlayerAlignment,
	RoleGuess
} from '$lib/types/discussion';

/** 可對單一獸首記錄的說法；舊筆記可能還有 unable，仍可顯示 */
export const claimOptions = ['genuine', 'fake'] as const;
export const alignmentOptions = ['good', 'unknown', 'bad'] as const;
export const roleGuessOptions = ['許愿', '方震', '老朝奉', '藥不然'] as const;
const roleCamps: Record<RoleGuess, PlayerAlignment> = {
	許愿: 'good',
	方震: 'good',
	老朝奉: 'bad',
	藥不然: 'bad'
};
export const guessedCamp = (role: RoleGuess | null): PlayerAlignment | null =>
	role && roleCamps[role];
export function emptyNote(subjectPlayerId: number): DiscussionNote {
	return {
		subjectPlayerId,
		artifactClaims: {},
		claimedAttacked: false,
		claimedUnable: false,
		alignment: 'unknown',
		roleGuess: null,
		memo: '',
		version: 0
	};
}
export function applyNoteChange(note: DiscussionNote, change: NoteChange): DiscussionNote {
	// 整輪的說法只能有一種，也不會再有獸首說法
	if ((change.field === 'claimedAttacked' || change.field === 'claimedUnable') && change.value)
		return {
			...note,
			claimedAttacked: change.field === 'claimedAttacked',
			claimedUnable: change.field === 'claimedUnable',
			artifactClaims: {}
		};
	// 猜了角色就等於判斷了陣營；改判陣營時，不相符的角色一併取消
	if (change.field === 'roleGuess')
		return {
			...note,
			roleGuess: change.value,
			alignment: guessedCamp(change.value) ?? note.alignment
		};
	if (change.field === 'alignment')
		return {
			...note,
			alignment: change.value,
			roleGuess: guessedCamp(note.roleGuess) === change.value ? note.roleGuess : null
		};
	if (change.field !== 'artifact') return { ...note, [change.field]: change.value };
	const artifactClaims = roundClaim(note) ? {} : { ...note.artifactClaims };
	if (change.value === null) delete artifactClaims[change.artifactId];
	else artifactClaims[change.artifactId] = change.value;
	return { ...note, artifactClaims, claimedAttacked: false, claimedUnable: false };
}
export function parseNotePatch(input: unknown): NotePatch {
	const invalid = () => {
		throw new Error('筆記格式不正確，備註最多 500 字');
	};
	if (!input || typeof input !== 'object' || Array.isArray(input)) return invalid();
	const data = input as Record<string, unknown>;
	if (
		Object.keys(data).some(
			(key) => !['round', 'subjectPlayerId', 'expectedVersion', 'change'].includes(key)
		)
	)
		return invalid();
	if (
		!Number.isInteger(data.round) ||
		Number(data.round) < 1 ||
		Number(data.round) > 3 ||
		!Number.isSafeInteger(data.subjectPlayerId) ||
		Number(data.subjectPlayerId) <= 0 ||
		!Number.isSafeInteger(data.expectedVersion) ||
		Number(data.expectedVersion) < 0
	)
		return invalid();
	if (!data.change || typeof data.change !== 'object' || Array.isArray(data.change))
		return invalid();
	const change = data.change as Record<string, unknown>;
	const allowed =
		change.field === 'artifact' ? ['field', 'artifactId', 'value'] : ['field', 'value'];
	if (Object.keys(change).some((key) => !allowed.includes(key))) return invalid();
	if (change.field === 'artifact') {
		if (
			!Number.isSafeInteger(change.artifactId) ||
			Number(change.artifactId) <= 0 ||
			(change.value !== null &&
				(typeof change.value !== 'string' || !['genuine', 'fake', 'unable'].includes(change.value)))
		)
			return invalid();
	} else if (change.field === 'claimedAttacked' || change.field === 'claimedUnable') {
		if (typeof change.value !== 'boolean') return invalid();
	} else if (change.field === 'memo') {
		if (typeof change.value !== 'string' || change.value.length > 500) return invalid();
	} else if (change.field === 'alignment') {
		if (!alignmentOptions.some((value) => value === change.value)) return invalid();
	} else if (change.field === 'roleGuess') {
		if (change.value !== null && !roleGuessOptions.some((role) => role === change.value))
			return invalid();
	} else return invalid();
	return data as unknown as NotePatch;
}

export function zodiacImage(animal: string) {
	const index =
		['鼠', '牛', '虎', '兔', '龍', '蛇', '馬', '羊', '猴', '雞', '狗', '豬'].indexOf(animal) + 1;
	return `/zodiac/zodiac_${String(index).padStart(2, '0')}.png`;
}

type RoundClaims = Pick<DiscussionNote, 'claimedAttacked' | 'claimedUnable'>;
type Claims = RoundClaims & Pick<DiscussionNote, 'artifactClaims'>;

/** 玩家對這一輪的說法，沒有指明獸首 */
export function roundClaim(note: RoundClaims): 'attacked' | 'unable' | null {
	if (note.claimedAttacked) return 'attacked';
	return note.claimedUnable ? 'unable' : null;
}

/** 有記錄說法的獸首；自述被攻擊或無法鑑定時不逐一列出 */
export function claimedArtifacts<T extends { id: number }>(note: Claims, artifacts: T[]): T[] {
	return roundClaim(note) ? [] : artifacts.filter(({ id }) => note.artifactClaims[id]);
}

export function hasClaim(note: Claims, artifacts: { id: number }[]): boolean {
	return roundClaim(note) !== null || claimedArtifacts(note, artifacts).length > 0;
}
