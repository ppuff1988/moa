import type { HistoryRound } from './action-history';
import type { DiscussionData, DiscussionNote } from './discussion';
import type { IdentificationResults, ResultArtifact, ResultPlayer } from './final-result';

/** 對局紀錄列表的一場；勝負與個人戰績使用同一份定義 */
export interface GameHistoryItem {
	gameId: string;
	roleName: string;
	camp: 'good' | 'bad';
	won: boolean;
	score: number;
	playerCount: number;
	startedAt: string | null;
	finishedAt: string | null;
}
export interface GameHistoryPage {
	games: GameHistoryItem[];
	/** 還有更早的對局時，帶入下一次查詢的 `before` */
	nextBefore: string | null;
}
/** 一輪的個人紀錄，只回傳給本人 */
export interface ReviewRound extends HistoryRound {
	players: DiscussionData['players'];
	artifacts: DiscussionData['artifacts'];
	notes: DiscussionNote[];
}
/** 單場回顧：結算時公開的內容，加上本人當時的行動與筆記 */
export interface GameReview {
	selfId: number;
	winner: string;
	xuYuanScore: number;
	allArtifacts: ResultArtifact[];
	players: ResultPlayer[];
	identificationResults: IdentificationResults | null;
	rounds: ReviewRound[];
}
