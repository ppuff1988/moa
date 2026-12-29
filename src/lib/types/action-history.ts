/** 行動歷史 API 的回傳內容；只包含本人的行動與公開資訊 */
export interface HistoryPlayer {
	playerId: number;
	nickname: string;
	color: string | null;
	colorCode: string | null;
	position: number;
}
export interface HistoryAction {
	id: number;
	type: string;
	data: Record<string, unknown>;
}
export interface HistoryArtifact {
	id: number;
	animal: string;
	votes: number;
	rank: number | null;
	colorBreakdown: Array<{ playerId: number; nickname: string; colorCode: string; chips: number }>;
}
export interface HistoryVoting {
	secondPlace: { id: number; isGenuine: boolean };
	artifacts: HistoryArtifact[];
}
export interface HistoryRound {
	roundNumber: number;
	myOrderIndex: number | null;
	playerOrder: HistoryPlayer[];
	votingResult: HistoryVoting | null;
	actions: HistoryAction[];
	isAttacked: boolean;
}
export interface ActionHistory {
	playerInfo: { id: number };
	rounds: HistoryRound[];
}
