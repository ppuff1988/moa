import { and, eq, sql } from 'drizzle-orm';
import type { GameHistoryItem, GameHistoryPage, GameReview } from '$lib/types/game-history';
import { getOwnActionRounds } from './action-history';
import { db } from './db';
import { gamePlayers, games } from './db/schema';
import { getDiscussion, getNotes } from './game-discussion';
import { getFinalResult } from './game-final-result';
import { participationsCte } from './participation-query';

export const GAME_HISTORY_PAGE_SIZE = 10;

/** 資料庫的時間欄位沒有時區，存的是 UTC */
const ISO_FORMAT = sql.raw(`'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'`);

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export const isGameId = (value: unknown): value is string =>
	typeof value === 'string' && UUID.test(value);

/** 由新到舊列出一個帳號打完的對局；`before` 是上一頁最後一場，從它之後接著列。 */
export async function listGameHistory(userId: number, before?: string): Promise<GameHistoryPage> {
	// 舊資料可能沒有結束時間，一律排在最後
	const rows = (await db.execute(sql`
		WITH ${participationsCte(sql`gp.user_id = ${userId}`)}, ordered AS (
			SELECT *, coalesce(finished_at, '-infinity'::timestamp) AS sort_at FROM participations
		)
		SELECT
			o.game_id AS "gameId", o.role_name AS "roleName", o.camp, o.won, o.total_score AS score,
			g.player_count AS "playerCount",
			(
				SELECT to_char(min(r.started_at), ${ISO_FORMAT}) FROM game_rounds r
				WHERE r.game_id = o.game_id
			) AS "startedAt",
			to_char(o.finished_at, ${ISO_FORMAT}) AS "finishedAt"
		FROM ordered o
		JOIN games g ON g.id = o.game_id
		${
			before
				? sql`WHERE (o.sort_at, o.game_id) < (
					SELECT sort_at, game_id FROM ordered WHERE game_id = ${before}
				)`
				: sql``
		}
		ORDER BY o.sort_at DESC, o.game_id DESC
		LIMIT ${GAME_HISTORY_PAGE_SIZE + 1}
	`)) as unknown as GameHistoryItem[];

	const page = rows.slice(0, GAME_HISTORY_PAGE_SIZE);
	return {
		games: page,
		nextBefore: rows.length > page.length ? page[page.length - 1].gameId : null
	};
}

/**
 * 單場回顧。賽後離開房間仍可查看，但只限參加過的人，且遊戲必須已經結算；
 * 其他情況一律回傳 null，不透露這場是否存在。
 */
export async function getGameReview(userId: number, gameId: string): Promise<GameReview | null> {
	const [seat] = await db
		.select({ game: games, playerId: gamePlayers.id })
		.from(gamePlayers)
		.innerJoin(games, eq(games.id, gamePlayers.gameId))
		.where(
			and(
				eq(gamePlayers.gameId, gameId),
				eq(gamePlayers.userId, userId),
				eq(games.status, 'finished')
			)
		)
		.limit(1);
	if (!seat) return null;

	const { game, playerId } = seat;
	const [result, history] = await Promise.all([
		getFinalResult(game),
		getOwnActionRounds(game.id, playerId)
	]);
	const rounds = await Promise.all(
		history.map(async ({ roundNumber, myOrderIndex, playerOrder, votingResult, ...round }) => {
			const [{ players, artifacts }, notes] = await Promise.all([
				getDiscussion(game, playerId, roundNumber),
				getNotes(game.id, playerId, roundNumber)
			]);
			return {
				roundNumber,
				myOrderIndex,
				playerOrder,
				votingResult,
				actions: round.actions,
				isAttacked: round.isAttacked,
				players,
				artifacts,
				notes
			};
		})
	);

	return {
		selfId: playerId,
		winner: result.winner,
		xuYuanScore: result.xuYuanScore,
		allArtifacts: result.allArtifacts,
		players: result.players,
		identificationResults: result.identificationResults,
		rounds
	};
}
