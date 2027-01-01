/**
 * room-update 是發給整個房間的公開事件，開發（src/lib/server/socket.ts）、
 * 正式（production-server.js）與 API 路由共用這份欄位白名單。
 * 不得加入角色、行動資格（會暴露被攻擊狀態）、房間密碼、Discord 連結或封鎖名單；個人角色由登入後的 API 另外載入。
 */

/**
 * @typedef {object} PublicGame
 * @property {string} id
 * @property {string} roomName
 * @property {number | null} hostId
 * @property {string} status
 * @property {boolean} autoAssignRolesAndColors
 * @property {boolean} onlineVotingEnabled
 * @property {number} playerCount
 * @property {boolean} isPublic
 */

/**
 * @typedef {object} PublicPlayer
 * @property {number} id
 * @property {number} userId
 * @property {string | null} nickname
 * @property {string | null} avatar
 * @property {string | null} color
 * @property {string | null} colorCode
 * @property {boolean | null} isHost
 * @property {boolean | null} isReady
 * @property {boolean | null} isOnline
 * @property {'active' | 'left'} roomPresence
 * @property {Date | null} leftAt
 * @property {Date | null} joinedAt
 */

/**
 * @param {PublicGame} game
 * @param {PublicPlayer[]} players
 */
export function toRoomUpdate(game, players) {
	return {
		game: {
			id: game.id,
			roomName: game.roomName,
			hostId: game.hostId,
			status: game.status,
			autoAssignRolesAndColors: game.autoAssignRolesAndColors,
			onlineVotingEnabled: game.onlineVotingEnabled,
			playerCount: game.playerCount,
			isPublic: game.isPublic
		},
		players: players.map((player) => ({
			id: player.id,
			userId: player.userId,
			nickname: player.nickname,
			avatar: player.avatar,
			color: player.color,
			colorCode: player.colorCode,
			isHost: player.isHost,
			isReady: player.isReady,
			isOnline: player.isOnline,
			roomPresence: player.roomPresence,
			leftAt: player.leftAt,
			joinedAt: player.joinedAt
		}))
	};
}

/**
 * 正式伺服器使用 pg 連線池讀取最新房間狀態。
 *
 * @param {{ query: (text: string, values: unknown[]) => Promise<{ rows: any[] }> }} pool
 * @param {string} gameId
 */
export async function fetchRoomUpdate(pool, gameId) {
	const [gameResult, playersResult] = await Promise.all([
		pool.query(
			`SELECT
				id,
				room_name AS "roomName",
				host_id AS "hostId",
				status,
				auto_assign_roles_and_colors AS "autoAssignRolesAndColors",
				online_voting_enabled AS "onlineVotingEnabled",
				player_count AS "playerCount",
				is_public AS "isPublic"
			FROM games
			WHERE id = $1`,
			[gameId]
		),
		pool.query(
			`SELECT
				gp.id,
				gp.user_id AS "userId",
				u.nickname,
				u.avatar,
				gp.color,
				gp.color_code AS "colorCode",
				gp.is_host AS "isHost",
				gp.is_ready AS "isReady",
				gp.is_online AS "isOnline",
				gp.room_presence AS "roomPresence",
				gp.left_at AS "leftAt",
				gp.joined_at AS "joinedAt"
			FROM game_players gp
			LEFT JOIN users u ON gp.user_id = u.id
			WHERE gp.game_id = $1
			ORDER BY gp.joined_at`,
			[gameId]
		)
	]);
	if (gameResult.rows.length === 0) throw new Error('遊戲不存在');

	return toRoomUpdate(gameResult.rows[0], playersResult.rows);
}
