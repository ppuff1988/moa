import {
	pgTable,
	text,
	timestamp,
	integer,
	boolean,
	json,
	index,
	check,
	unique,
	uniqueIndex,
	serial,
	uuid,
	type AnyPgColumn
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { GAME_STATUSES } from '../../types/game';
import type { ArtifactClaim, PlayerAlignment, RoleGuess } from '$lib/types/discussion';

export const user = pgTable('users', {
	id: serial('id').primaryKey(),
	email: text('email').notNull().unique(),
	nickname: text('nickname').notNull(),
	isTest: boolean('is_test').notNull().default(false),
	passwordHash: text('password_hash'), // 改為可選，因為 OAuth 用戶不需要密碼
	avatar: text('avatar'), // 用戶頭像 URL，可選
	emailVerified: boolean('email_verified').default(false), // Email 是否已驗證
	emailVerificationToken: text('email_verification_token'), // Email 驗證 token
	emailVerificationTokenExpiresAt: timestamp('email_verification_token_expires_at', {
		withTimezone: true,
		mode: 'date'
	}), // Email 驗證 token 過期時間
	tokenVersion: integer('token_version').notNull().default(0),
	defaultDiscordInviteUrl: text('default_discord_invite_url'), // 上次填寫的 Discord 連結，下次建房自動帶入
	createdAt: timestamp('created_at').defaultNow(),
	updatedAt: timestamp('updated_at').defaultNow()
});

export const oauthAccount = pgTable(
	'oauth_accounts',
	{
		providerId: text('provider_id').notNull(), // 'google', 'github', etc.
		providerUserId: text('provider_user_id').notNull(), // OAuth 提供者的用戶 ID
		userId: integer('user_id')
			.notNull()
			.references(() => user.id),
		createdAt: timestamp('created_at').defaultNow()
	},
	(table) => ({
		pk: {
			name: 'oauth_accounts_pkey',
			columns: [table.providerId, table.providerUserId]
		}
	})
);

export const session = pgTable('sessions', {
	id: text('id').primaryKey(),
	userId: integer('user_id').notNull(),
	expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'date' }).notNull()
});

export const passwordResetToken = pgTable('password_reset_tokens', {
	id: serial('id').primaryKey(),
	userId: integer('user_id')
		.notNull()
		.references(() => user.id),
	token: text('token').notNull().unique(),
	expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'date' }).notNull(),
	createdAt: timestamp('created_at').defaultNow(),
	usedAt: timestamp('used_at')
});

export const games = pgTable(
	'games',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		roomName: text('room_name').notNull().unique(), // 房間名稱必須唯一
		roomPassword: text('room_password'), // 公開房沒有密碼
		hostId: integer('host_id')
			.notNull()
			.references(() => user.id),
		status: text('status', { enum: GAME_STATUSES }).notNull().default('waiting'), // waiting: 等待玩家, selecting: 選角階段, playing: 遊戲中, finished: 正常結束, terminated: 強制結束
		autoAssignRolesAndColors: boolean('auto_assign_roles_and_colors').notNull().default(false),
		onlineVotingEnabled: boolean('online_voting_enabled').notNull().default(false),
		isPublic: boolean('is_public').notNull().default(false),
		discordInviteUrl: text('discord_invite_url'), // 只透過 /discord API 回傳給房內成員
		blockedUserIds: integer('blocked_user_ids')
			.array()
			.notNull()
			.default(sql`'{}'`), // 被房主封鎖、不能再加入這間房的帳號
		seatingMode: text('seating_mode', { enum: ['random', 'manual'] })
			.notNull()
			.default('random'),
		seatOrder: json('seat_order').$type<number[] | null>(),
		playerCount: integer('player_count').notNull().default(0),
		totalScore: integer('total_score').default(0), // 許愿陣營總分
		/** 再玩一局時，接續的上一局 */
		rematchOf: uuid('rematch_of').references((): AnyPgColumn => games.id, {
			onDelete: 'set null'
		}),
		createdAt: timestamp('created_at').defaultNow(),
		updatedAt: timestamp('updated_at').defaultNow(),
		finishedAt: timestamp('finished_at')
	},
	(table) => ({
		roomNameIdx: index('games_room_name_idx').on(table.roomName),
		statusIdx: index('games_status_idx').on(table.status),
		rematchOfIdx: index('games_rematch_of_idx').on(table.rematchOf),
		publicWaitingIdx: index('games_public_waiting_idx')
			.on(table.createdAt.desc())
			.where(sql`${table.isPublic} AND ${table.status} = 'waiting'`),
		roomAccessCheck: check(
			'games_room_access_check',
			sql`
			(${table.isPublic} AND ${table.roomPassword} IS NULL AND ${table.discordInviteUrl} IS NOT NULL)
			OR (NOT ${table.isPublic} AND ${table.roomPassword} IS NOT NULL)
		`
		)
	})
);

export const roles = pgTable('roles', {
	id: serial('id').primaryKey(),
	name: text('name').notNull().unique(), // 許愿, 老朝奉, 黃煙煙, 方震, 木戶加奈, 姬云浮, 鄭國渠, 藥不然
	camp: text('camp').notNull(), // 許愿陣營, 老朝奉陣營
	skill: json('skill').notNull(), // 技能種類
	canCheckArtifact: boolean('can_check_artifact').default(false), // 是否能鑑寶
	canAttack: boolean('can_attack').default(false), // 是否能偷襲
	canCheckPeople: boolean('can_check_people').default(false), // 是否能鑑定玩家
	canSwap: boolean('can_swap').default(false), // 是否能交換真偽
	canBlock: boolean('can_block').default(false), // 是否能封鎖寶物
	canFool: boolean('can_fool').default(false) // 是否能迷惑
});

export const gamePlayers = pgTable(
	'game_players',
	{
		id: serial('id').primaryKey(),
		gameId: uuid('game_id')
			.notNull()
			.references(() => games.id),
		userId: integer('user_id')
			.notNull()
			.references(() => user.id),
		roleId: integer('role_id').references(() => roles.id),
		color: text('color'), // 紅, 橙, 黃, 綠, 藍, 紫, 黑, 白
		colorCode: text('color_code'), // #EF4444, #F97316, #EAB308, #22C55E, #3B82F6, #A855F7, #1F2937, #F3F4F6
		isHost: boolean('is_host').default(false),
		isReady: boolean('is_ready').default(false),
		isOnline: boolean('is_online').default(true),
		roomPresence: text('room_presence', { enum: ['active', 'left'] })
			.notNull()
			.default('active'),
		canAction: boolean('can_action').default(true), // 當前是否能行動
		attackedRounds: integer('attacked_rounds').array().default([]), // 記錄第幾回合被攻擊
		blockedRound: integer('blocked_round'), // 記錄黃煙煙和木戶加奈天生的無法行動回合（1-3隨機）
		joinedAt: timestamp('joined_at').defaultNow(),
		lastActiveAt: timestamp('last_active_at').defaultNow(),
		offlineSince: timestamp('offline_since', { withTimezone: true, mode: 'date' }), // 這次離線的起算時間，在線時為 NULL
		leftAt: timestamp('left_at') // 玩家離開時間
	},
	(table) => ({
		gameUserUnique: unique('game_players_game_id_user_id_key').on(table.gameId, table.userId),
		gameColorUnique: unique('game_players_game_id_color_key').on(table.gameId, table.color),
		roomPresenceConsistencyCheck: check(
			'game_players_room_presence_consistency_check',
			sql`
			(${table.roomPresence} = 'active' AND ${table.leftAt} IS NULL)
			OR (${table.roomPresence} = 'left' AND ${table.leftAt} IS NOT NULL)
		`
		)
	})
);

export const gameArtifacts = pgTable('game_artifacts', {
	id: serial('id').primaryKey(),
	gameId: uuid('game_id')
		.notNull()
		.references(() => games.id),
	round: integer('round').notNull(), // 1, 2, 3
	animal: text('animal').notNull(), // 鼠, 牛, 虎, 兔, 龍, 蛇, 馬, 羊, 猴, 雞, 狗, 豬
	isGenuine: boolean('is_genuine').notNull(), // true: 真品, false: 假品
	isSwapped: boolean('is_swapped').default(false), // 是否老朝奉交換過
	isBlocked: boolean('is_blocked').default(false), // 是否被鄭國渠封鎖
	votes: integer('votes').default(0), // 投票數
	voteRank: integer('vote_rank') // 投票排名 (1=第一名, 2=第二名, null=未排名)
});

export const gameRounds = pgTable('game_rounds', {
	id: serial('id').primaryKey(),
	gameId: uuid('game_id')
		.notNull()
		.references(() => games.id),
	round: integer('round').notNull(), // 1, 2, 3
	phase: text('phase', {
		enum: ['action', 'discussion', 'voting', 'result', 'identification', 'completed']
	}).notNull(), // action: 行動階段, discussion: 討論階段, voting: 投票階段, result: 結果公布階段, identification: 鑑人階段, completed: 已完成
	actionOrder: json('action_order'), // [playerId1, playerId2, ...]	// 行動順序記錄
	startedAt: timestamp('started_at').defaultNow(),
	completedAt: timestamp('completed_at')
});

export const gameVoteSubmissions = pgTable(
	'game_vote_submissions',
	{
		id: serial('id').primaryKey(),
		gameId: uuid('game_id')
			.notNull()
			.references(() => games.id, { onDelete: 'cascade' }),
		roundId: integer('round_id')
			.notNull()
			.references(() => gameRounds.id, { onDelete: 'cascade' }),
		playerId: integer('player_id')
			.notNull()
			.references(() => gamePlayers.id, { onDelete: 'cascade' }),
		submittedAt: timestamp('submitted_at').defaultNow()
	},
	(table) => ({
		roundPlayerIdx: uniqueIndex('game_vote_submissions_round_player_idx').on(
			table.roundId,
			table.playerId
		),
		gameRoundIdx: index('game_vote_submissions_game_round_idx').on(table.gameId, table.roundId)
	})
);

export const artifactVoteAllocations = pgTable(
	'artifact_vote_allocations',
	{
		id: serial('id').primaryKey(),
		submissionId: integer('submission_id')
			.notNull()
			.references(() => gameVoteSubmissions.id, { onDelete: 'cascade' }),
		artifactId: integer('artifact_id')
			.notNull()
			.references(() => gameArtifacts.id, { onDelete: 'cascade' }),
		chipCount: integer('chip_count').notNull()
	},
	(table) => ({
		chipCountCheck: check(
			'artifact_vote_allocations_chip_count_check',
			sql`${table.chipCount} > 0`
		),
		submissionArtifactIdx: uniqueIndex('artifact_vote_allocations_submission_artifact_idx').on(
			table.submissionId,
			table.artifactId
		),
		artifactIdx: index('artifact_vote_allocations_artifact_idx').on(table.artifactId)
	})
);

export const gameActions = pgTable('game_actions', {
	id: serial('id').primaryKey(),
	gameId: uuid('game_id')
		.notNull()
		.references(() => games.id),
	roundId: integer('round_id')
		.notNull()
		.references(() => gameRounds.id),
	playerId: integer('player_id')
		.notNull()
		.references(() => gamePlayers.id),
	ordering: integer('ordering').notNull(), // 行動順序
	actionData: json('action_data'), // 行動詳細資料
	timestamp: timestamp('timestamp').defaultNow()
});

export const gameDiscussionNotes = pgTable(
	'game_discussion_notes',
	{
		id: serial('id').primaryKey(),
		gameId: uuid('game_id')
			.notNull()
			.references(() => games.id, { onDelete: 'cascade' }),
		roundId: integer('round_id')
			.notNull()
			.references(() => gameRounds.id, { onDelete: 'cascade' }),
		ownerPlayerId: integer('owner_player_id')
			.notNull()
			.references(() => gamePlayers.id, { onDelete: 'cascade' }),
		subjectPlayerId: integer('subject_player_id')
			.notNull()
			.references(() => gamePlayers.id, { onDelete: 'cascade' }),
		artifactClaims: json('artifact_claims')
			.$type<Record<string, ArtifactClaim>>()
			.notNull()
			.default({}),
		claimedAttacked: boolean('claimed_attacked').notNull().default(false),
		claimedUnable: boolean('claimed_unable').notNull().default(false),
		alignment: text('alignment').$type<PlayerAlignment>().notNull().default('unknown'),
		roleGuess: text('role_guess').$type<RoleGuess>(),
		memo: text('memo').notNull().default(''),
		version: integer('version').notNull().default(1),
		updatedAt: timestamp('updated_at').notNull().defaultNow()
	},
	(table) => ({
		ownerSubjectRound: uniqueIndex('discussion_notes_owner_subject_round_idx').on(
			table.roundId,
			table.ownerPlayerId,
			table.subjectPlayerId
		),
		validVersion: check('discussion_notes_version_check', sql`${table.version} > 0`),
		validMemo: check('discussion_notes_memo_check', sql`length(${table.memo}) <= 500`),
		validAlignment: check(
			'discussion_notes_alignment_check',
			sql`${table.alignment} IN ('good', 'unknown', 'bad')`
		),
		validRoleGuess: check(
			'discussion_notes_role_guess_check',
			sql`${table.roleGuess} IN ('許愿', '方震', '老朝奉', '藥不然')`
		)
	})
);

export const identificationVotes = pgTable('identification_votes', {
	id: serial('id').primaryKey(),
	gameId: uuid('game_id')
		.notNull()
		.references(() => games.id),
	playerId: integer('player_id')
		.notNull()
		.references(() => gamePlayers.id),
	votedLaoChaoFeng: integer('voted_lao_chao_feng').references(() => gamePlayers.id), // 投票老朝奉
	votedXuYuan: integer('voted_xu_yuan').references(() => gamePlayers.id), // 投票許愿
	votedFangZhen: integer('voted_fang_zhen').references(() => gamePlayers.id), // 投票方震
	createdAt: timestamp('created_at').defaultNow()
});
export type PasswordResetToken = typeof passwordResetToken.$inferSelect;

export type Role = typeof roles.$inferSelect;
export type GameArtifact = typeof gameArtifacts.$inferSelect;
export type User = typeof user.$inferSelect;
export type Game = typeof games.$inferSelect;
export type GamePlayer = typeof gamePlayers.$inferSelect;
export type GameRound = typeof gameRounds.$inferSelect;
export type GameAction = typeof gameActions.$inferSelect;
export type GameVoteSubmission = typeof gameVoteSubmissions.$inferSelect;
export type ArtifactVoteAllocation = typeof artifactVoteAllocations.$inferSelect;
export type IdentificationVote = typeof identificationVotes.$inferSelect;
export type OAuthAccount = typeof oauthAccount.$inferSelect;
export type Session = typeof session.$inferSelect;
