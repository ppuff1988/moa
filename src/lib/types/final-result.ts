/** 完賽結果；只在遊戲結束後公開 */
export interface ResultArtifact {
	id?: number;
	round?: number;
	voteRank?: number | null;
	isGenuine: boolean;
	animal: string;
}
export interface ResultPlayer {
	id: number | string;
	nickname: string;
	roleName?: string | null;
	camp?: string | null;
	colorCode?: string | null;
}
export interface IdentificationVote {
	voterName: string;
	votedFor: string;
	voterColorCode: string | null;
	votedColorCode: string | null;
}
export interface IdentificationResult {
	success: boolean;
	targetName?: string;
	actualName?: string;
	votes?: number;
	required?: number;
	voteDetails?: IdentificationVote[];
}
export type IdentificationTarget = 'laoChaoFeng' | 'xuYuan' | 'fangZhen';
export type IdentificationResults = Partial<
	Record<IdentificationTarget, IdentificationResult | null>
>;
