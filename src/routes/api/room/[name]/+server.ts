import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { verifyPlayerInRoom } from '$lib/server/api-helpers';
import { db } from '$lib/server/db';
import { gamePlayers, user } from '$lib/server/db/schema';
import { canEndGame } from '$lib/server/game-room-end';
import { privateHeaders } from '$lib/server/private-headers';
import { eq } from 'drizzle-orm';

export const GET: RequestHandler = async ({ request, params, setHeaders }) => {
	setHeaders(privateHeaders);
	const verifyResult = await verifyPlayerInRoom(request, params.name!);
	if ('error' in verifyResult) {
		return verifyResult.error;
	}

	const { user: currentUser, game, player: playerInRoom } = verifyResult;

	// 獲取房間所有玩家資訊
	const playersWithRoles = await db
		.select({
			id: gamePlayers.id,
			userId: gamePlayers.userId,
			nickname: user.nickname,
			avatar: user.avatar,
			isHost: gamePlayers.isHost,
			isOnline: gamePlayers.isOnline,
			roomPresence: gamePlayers.roomPresence,
			isReady: gamePlayers.isReady,
			roleId: gamePlayers.roleId,
			color: gamePlayers.color,
			joinedAt: gamePlayers.joinedAt
		})
		.from(gamePlayers)
		.innerJoin(user, eq(gamePlayers.userId, user.id))
		.where(eq(gamePlayers.gameId, game.id));
	const players = playersWithRoles.map((player) => ({
		...player,
		roleId: player.userId === currentUser.id ? player.roleId : null
	}));

	return json({
		game: {
			id: game.id,
			roomName: game.roomName,
			hostId: game.hostId,
			status: game.status,
			autoAssignRolesAndColors: game.autoAssignRolesAndColors,
			onlineVotingEnabled: game.onlineVotingEnabled,
			playerCount: game.playerCount,
			isPublic: game.isPublic,
			totalScore: game.totalScore,
			createdAt: game.createdAt,
			updatedAt: game.updatedAt
		},
		canEndGame: await canEndGame(game, currentUser.id),
		players,
		currentPlayer: {
			id: playerInRoom.id,
			userId: currentUser.id,
			nickname: currentUser.nickname,
			avatar: currentUser.avatar,
			isHost: playerInRoom.isHost
		}
	});
};
