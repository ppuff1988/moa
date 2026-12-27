// Game-related type definitions

export const GAME_STATUSES = ['waiting', 'selecting', 'playing', 'finished', 'terminated'] as const;
export type GameStatus = (typeof GAME_STATUSES)[number];

export type RoomPresence = 'active' | 'left';

export interface Player {
	id: number | string;
	userId: number;
	nickname: string;
	roleId?: number | null;
	color?: string | null;
	colorCode?: string;
	actionStatus?: string;
	roleName?: string | null;
	role?: string | null; // Alias for roleName for compatibility
	camp?: string; // Player's camp: 'good' or 'bad'
	isHost: boolean;
	isReady: boolean;
	isOnline: boolean;
	roomPresence?: RoomPresence;
	leftAt?: string | Date | null;
	avatar?: string | null; // Player's avatar URL
}

export interface User {
	id: number;
	nickname: string;
}

export interface BeastHead {
	id: number;
	animal: string;
	identifiedIsGenuine?: boolean;
	isBlocked?: boolean;
	votes: number;
	voteRank?: number | null;
	round?: number;
}

export interface PublishedVotingResult {
	round: number;
	artifacts?: Array<{
		id: number;
		animal: string;
		votes: number;
		rank: number | null;
		colorBreakdown: Array<{
			color: string;
			colorCode: string;
			chips: number;
		}>;
	}>;
	firstPlace: {
		id: number;
		animal: string;
		votes: number;
		rank: 1;
	};
	secondPlace: {
		id: number;
		animal: string;
		votes: number;
		rank: 2;
		isGenuine: boolean;
	};
}

export interface FinalArtifact extends BeastHead {
	isGenuine: boolean;
}

export interface ActionedPlayer {
	id: number;
	nickname: string;
	color: string;
	colorCode: string;
	roleName?: string | null;
}

export interface SkillActions {
	checkArtifact: number;
	checkPeople: number;
	block: number;
	attack: number;
	swap: number;
}

export interface IdentifiedPlayerResult {
	playerId: number;
	nickname: string;
	camp: string;
}

export type GamePhase = 'identification' | 'skill' | 'assign-next';

export type RoundPhase =
	| 'action'
	| 'discussion'
	| 'voting'
	| 'result'
	| 'identification'
	| 'finished';

export interface PerformedAction {
	type: string;
	data: Record<string, unknown>;
}

export interface UsedSkills {
	checkArtifact: number;
	checkPeople: number;
	block: number;
	attack: number;
	swap: number;
}

export interface IdentificationResult {
	success: boolean;
	targetId: number;
	targetName?: string;
	actualName?: string;
	votes?: number;
	required?: number;
}

export interface FinalGameResult {
	winner: string;
	xuYuanScore: number;
	identificationResults?: {
		laoChaoFeng?: IdentificationResult;
		xuYuan?: IdentificationResult;
		fangZhen?: IdentificationResult;
	};
	allArtifacts: FinalArtifact[];
	players: Array<{
		id: number;
		nickname: string;
		roleName: string;
		camp: string;
		colorCode: string;
	}>;
}
