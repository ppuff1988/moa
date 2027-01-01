export type SeatingMode = 'random' | 'manual';
export type ArtifactClaim = 'genuine' | 'fake' | 'unable';
export type PlayerAlignment = 'good' | 'unknown' | 'bad';
/** 鑑人與計分時會被找的角色 */
export type RoleGuess = '許愿' | '方震' | '老朝奉' | '藥不然';
export interface DiscussionPlayer {
	playerId: number;
	nickname: string;
	color: string | null;
	colorCode: string | null;
	seatPosition: number | null;
	actionPosition: number | null;
	speakingPosition: number | null;
}
export interface DiscussionNote {
	subjectPlayerId: number;
	artifactClaims: Record<string, ArtifactClaim>;
	/** 自述這一輪被攻擊；與 claimedUnable 擇一，成立時沒有獸首說法 */
	claimedAttacked: boolean;
	/** 自述這一輪無法鑑定，沒有指明獸首 */
	claimedUnable: boolean;
	alignment: PlayerAlignment;
	/** 猜測的角色；陣營一定與 alignment 一致 */
	roleGuess: RoleGuess | null;
	memo: string;
	version: number;
}
export type NoteChange =
	| { field: 'artifact'; artifactId: number; value: ArtifactClaim | null }
	| { field: 'claimedAttacked'; value: boolean }
	| { field: 'claimedUnable'; value: boolean }
	| { field: 'alignment'; value: PlayerAlignment }
	| { field: 'roleGuess'; value: RoleGuess | null }
	| { field: 'memo'; value: string };
export interface NotePatch {
	round: number;
	subjectPlayerId: number;
	expectedVersion: number;
	change: NoteChange;
}
export interface DiscussionData {
	gameId: string;
	ownerPlayerId: number;
	/** 本人的陣營，只回傳給本人；決定可以猜哪些角色 */
	ownerCamp: 'good' | 'bad' | null;
	round: number;
	availableRounds: number[];
	editable: boolean;
	notesAvailable: boolean;
	seatOrder: number[] | null;
	players: DiscussionPlayer[];
	artifacts: Array<{ id: number; animal: string }>;
	myClaims: Record<string, ArtifactClaim>;
}
