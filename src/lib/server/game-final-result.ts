import { eq } from 'drizzle-orm';
import { db } from './db';
import {
	gameArtifacts,
	gamePlayers,
	identificationVotes,
	roles,
	user,
	type Game
} from './db/schema';
import {
	calculateIdentificationResultsFromVotes,
	determineWinner,
	type PlayerWithRole
} from './game-identification-helpers';
import { getIdentificationVotingState } from './identification-voting';

type Executor = Pick<typeof db, 'select'>;

const ALL_GENUINE_COUNT = 6;

/**
 * 整局的參賽名單。結算時全員必須在場，之後離房只會改變 presence，
 * 因此不可用目前的房間資格過濾，否則賽後離房會改寫已公布的門檻與明細。
 */
export async function getSettlementRoster(
	gameId: string,
	executor: Executor = db
): Promise<PlayerWithRole[]> {
	return executor
		.select({
			playerId: gamePlayers.id,
			userId: gamePlayers.userId,
			nickname: user.nickname,
			roleName: roles.name,
			camp: roles.camp,
			colorCode: gamePlayers.colorCode
		})
		.from(gamePlayers)
		.leftJoin(roles, eq(gamePlayers.roleId, roles.id))
		.innerJoin(user, eq(gamePlayers.userId, user.id))
		.where(eq(gamePlayers.gameId, gameId))
		.orderBy(gamePlayers.id);
}

/** 即時事件與重載 API 共用的完賽結果；只依結算後不再變動的資料產生。 */
export async function getFinalResult(
	game: Pick<Game, 'id' | 'totalScore'>,
	executor: Executor = db
) {
	const allArtifacts = await executor
		.select()
		.from(gameArtifacts)
		.where(eq(gameArtifacts.gameId, game.id))
		.orderBy(gameArtifacts.id);
	// 只保留被選中的獸首（每回合的第一名和第二名）
	const selectedArtifacts = allArtifacts.filter((a) => a.voteRank === 1 || a.voteRank === 2);
	const genuineCount = selectedArtifacts.filter((a) => a.isGenuine).length;
	const players = await getSettlementRoster(game.id, executor);

	// 六件全真時直接獲勝，沒有鑑人階段。不可改用總分判斷：鑑人加分後也可能剛好六分。
	const needIdentification = genuineCount < ALL_GENUINE_COUNT;
	let identificationResults = null;
	if (needIdentification) {
		const votes = await executor
			.select()
			.from(identificationVotes)
			.where(eq(identificationVotes.gameId, game.id));
		identificationResults = calculateIdentificationResultsFromVotes(
			players,
			getIdentificationVotingState(players, votes).validVotes
		);
	}

	const xuYuanScore = game.totalScore ?? 0;
	return {
		winner: determineWinner(xuYuanScore),
		xuYuanScore,
		genuineCount,
		needIdentification,
		allArtifacts: selectedArtifacts.map((a) => ({
			id: a.id,
			round: a.round,
			animal: a.animal,
			isGenuine: a.isGenuine,
			voteRank: a.voteRank,
			votes: a.votes
		})),
		players: players.map((p) => ({
			id: p.playerId,
			nickname: p.nickname,
			roleName: p.roleName,
			camp: p.camp,
			colorCode: p.colorCode
		})),
		identificationResults
	};
}
