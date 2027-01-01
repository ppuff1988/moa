-- ==========================================
-- 古董局中局 - 資料庫初始化腳本
-- ==========================================
-- 此腳本會：
-- 1. 清理所有現有資料表
-- 2. 創建完整的資料庫結構
-- 3. 插入 8 個遊戲角色資料
-- 4. 插入 8 個測試使用者資料
-- ==========================================

-- ==========================================
-- 第一部分：清理現有表
-- ==========================================
-- 結構重建後，migration 紀錄必須一併清除，否則 db:migrate 會跳過尚未套用的變更
DROP TABLE IF EXISTS schema_migrations;
DROP TABLE IF EXISTS game_discussion_notes CASCADE;
DROP TABLE IF EXISTS identification_votes CASCADE;
DROP TABLE IF EXISTS artifact_vote_allocations CASCADE;
DROP TABLE IF EXISTS game_vote_submissions CASCADE;
DROP TABLE IF EXISTS game_actions CASCADE;
DROP TABLE IF EXISTS game_rounds CASCADE;
DROP TABLE IF EXISTS game_artifacts CASCADE;
DROP TABLE IF EXISTS game_players CASCADE;
DROP TABLE IF EXISTS games CASCADE;
DROP TABLE IF EXISTS roles CASCADE;
DROP TABLE IF EXISTS password_reset_tokens CASCADE;
DROP TABLE IF EXISTS sessions CASCADE;
DROP TABLE IF EXISTS oauth_accounts CASCADE;
DROP TABLE IF EXISTS users CASCADE;

-- ==========================================
-- 第二部分：創建表結構
-- ==========================================

-- 1. 使用者表
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    nickname TEXT NOT NULL,
    is_test BOOLEAN NOT NULL DEFAULT FALSE,
    password_hash TEXT,
    avatar TEXT,
    email_verified BOOLEAN DEFAULT FALSE,
    email_verification_token TEXT,
    email_verification_token_expires_at TIMESTAMPTZ,
    token_version INTEGER NOT NULL DEFAULT 0,
    default_discord_invite_url TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX users_email_idx ON users(email);
CREATE INDEX users_email_verification_token_idx ON users(email_verification_token) WHERE email_verification_token IS NOT NULL;

-- 2. OAuth 帳號表
CREATE TABLE oauth_accounts (
    provider_id TEXT NOT NULL,
    provider_user_id TEXT NOT NULL,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMP DEFAULT NOW(),
    PRIMARY KEY (provider_id, provider_user_id)
);

CREATE INDEX oauth_accounts_user_id_idx ON oauth_accounts(user_id);

-- 3. 會話表
CREATE TABLE sessions (
    id TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX sessions_user_id_idx ON sessions(user_id);

-- 4. 密碼重置 Token 表
CREATE TABLE password_reset_tokens (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token TEXT NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMP DEFAULT NOW(),
    used_at TIMESTAMP
);

CREATE INDEX password_reset_tokens_token_idx ON password_reset_tokens(token);
CREATE INDEX password_reset_tokens_user_id_idx ON password_reset_tokens(user_id);

-- 5. 遊戲表
CREATE TABLE games (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_name TEXT NOT NULL UNIQUE,
    room_password TEXT,
    host_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'selecting', 'playing', 'finished', 'terminated')),
    auto_assign_roles_and_colors BOOLEAN NOT NULL DEFAULT FALSE,
    online_voting_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    is_public BOOLEAN NOT NULL DEFAULT FALSE,
    discord_invite_url TEXT,
    blocked_user_ids INTEGER[] NOT NULL DEFAULT '{}',
    player_count INTEGER NOT NULL DEFAULT 0 CHECK (player_count >= 0 AND player_count <= 8),
    total_score INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    finished_at TIMESTAMP,
    CONSTRAINT games_room_access_check CHECK (
        (is_public AND room_password IS NULL AND discord_invite_url IS NOT NULL)
        OR (NOT is_public AND room_password IS NOT NULL)
    )
);

CREATE INDEX games_room_name_idx ON games(room_name);
CREATE INDEX games_status_idx ON games(status);
CREATE INDEX games_host_id_idx ON games(host_id);
CREATE INDEX games_finished_score_idx ON games(finished_at DESC, id)
    WHERE status = 'finished' AND total_score IS NOT NULL;
CREATE INDEX games_public_waiting_idx ON games(created_at DESC)
    WHERE is_public AND status = 'waiting';

-- 6. 角色表
CREATE TABLE roles (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    camp TEXT NOT NULL CHECK (camp IN ('good', 'bad')),
    skill JSONB NOT NULL,
    can_check_artifact BOOLEAN DEFAULT FALSE,
    can_attack BOOLEAN DEFAULT FALSE,
    can_check_people BOOLEAN DEFAULT FALSE,
    can_swap BOOLEAN DEFAULT FALSE,
    can_block BOOLEAN DEFAULT FALSE,
    can_fool BOOLEAN DEFAULT FALSE
);

CREATE INDEX roles_camp_idx ON roles(camp);

-- 7. 遊戲玩家表
CREATE TABLE game_players (
    id SERIAL PRIMARY KEY,
    game_id UUID NOT NULL REFERENCES games(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role_id INTEGER REFERENCES roles(id) ON DELETE SET NULL,
    color TEXT,
    color_code TEXT,
    is_host BOOLEAN DEFAULT FALSE,
    is_ready BOOLEAN DEFAULT FALSE,
    is_online BOOLEAN DEFAULT TRUE,
    room_presence TEXT NOT NULL DEFAULT 'active' CHECK (room_presence IN ('active', 'left')),
    can_action BOOLEAN DEFAULT TRUE,
    attacked_rounds INTEGER[] DEFAULT '{}',
    blocked_round INTEGER,
    left_at TIMESTAMP,
    CONSTRAINT game_players_room_presence_consistency_check CHECK (
        (room_presence = 'active' AND left_at IS NULL)
        OR (room_presence = 'left' AND left_at IS NOT NULL)
    ),
    joined_at TIMESTAMP DEFAULT NOW(),
    last_active_at TIMESTAMP DEFAULT NOW(),
    offline_since TIMESTAMPTZ,
    UNIQUE(game_id, user_id),
    UNIQUE(game_id, color)
);

CREATE INDEX game_players_game_id_idx ON game_players(game_id);
CREATE INDEX game_players_user_id_idx ON game_players(user_id);
CREATE INDEX game_players_role_id_idx ON game_players(role_id);
CREATE INDEX game_players_game_user_id_idx ON game_players(game_id, user_id, id DESC);

-- 8. 遊戲文物表
CREATE TABLE game_artifacts (
    id SERIAL PRIMARY KEY,
    game_id UUID NOT NULL REFERENCES games(id) ON DELETE CASCADE,
    round INTEGER NOT NULL CHECK (round > 0),
    animal TEXT NOT NULL,
    is_genuine BOOLEAN NOT NULL,
    is_swapped BOOLEAN DEFAULT FALSE,
    is_blocked BOOLEAN DEFAULT FALSE,
    is_fool BOOLEAN DEFAULT FALSE,
    votes INTEGER DEFAULT 0 CHECK (votes >= 0),
    vote_rank INTEGER
);

CREATE INDEX game_artifacts_game_id_idx ON game_artifacts(game_id);
CREATE INDEX game_artifacts_round_idx ON game_artifacts(game_id, round);

-- 9. 遊戲回合表
CREATE TABLE game_rounds (
    id SERIAL PRIMARY KEY,
    game_id UUID NOT NULL REFERENCES games(id) ON DELETE CASCADE,
    round INTEGER NOT NULL CHECK (round > 0),
    phase TEXT NOT NULL CHECK (phase IN ('action', 'discussion', 'voting', 'result', 'identification', 'completed')),
    action_order JSONB,
    started_at TIMESTAMP DEFAULT NOW(),
    completed_at TIMESTAMP,
    UNIQUE(game_id, round)
);

CREATE INDEX game_rounds_game_id_idx ON game_rounds(game_id);
CREATE INDEX game_rounds_phase_idx ON game_rounds(game_id, phase);

-- 10. 線上投票提交記錄
CREATE TABLE game_vote_submissions (
    id SERIAL PRIMARY KEY,
    game_id UUID NOT NULL REFERENCES games(id) ON DELETE CASCADE,
    round_id INTEGER NOT NULL REFERENCES game_rounds(id) ON DELETE CASCADE,
    player_id INTEGER NOT NULL REFERENCES game_players(id) ON DELETE CASCADE,
    submitted_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(round_id, player_id)
);

CREATE INDEX game_vote_submissions_game_round_idx ON game_vote_submissions(game_id, round_id);

-- 11. 線上投票籌碼明細
CREATE TABLE artifact_vote_allocations (
    id SERIAL PRIMARY KEY,
    submission_id INTEGER NOT NULL REFERENCES game_vote_submissions(id) ON DELETE CASCADE,
    artifact_id INTEGER NOT NULL REFERENCES game_artifacts(id) ON DELETE CASCADE,
    chip_count INTEGER NOT NULL CHECK (chip_count > 0),
    UNIQUE(submission_id, artifact_id)
);

CREATE INDEX artifact_vote_allocations_artifact_idx ON artifact_vote_allocations(artifact_id);

-- 12. 遊戲行動表
CREATE TABLE game_actions (
    id SERIAL PRIMARY KEY,
    game_id UUID NOT NULL REFERENCES games(id) ON DELETE CASCADE,
    round_id INTEGER NOT NULL REFERENCES game_rounds(id) ON DELETE CASCADE,
    player_id INTEGER NOT NULL REFERENCES game_players(id) ON DELETE CASCADE,
    ordering INTEGER NOT NULL CHECK (ordering >= 0),
    action_data JSONB,
    timestamp TIMESTAMP DEFAULT NOW()
);

CREATE INDEX game_actions_round_order_idx ON game_actions(round_id, ordering);
CREATE INDEX game_actions_player_idx ON game_actions(player_id);
CREATE INDEX game_actions_game_id_idx ON game_actions(game_id);

-- 13. 鑑人階段投票記錄
CREATE TABLE identification_votes (
    id SERIAL PRIMARY KEY,
    game_id UUID NOT NULL REFERENCES games(id) ON DELETE CASCADE,
    player_id INTEGER NOT NULL REFERENCES game_players(id) ON DELETE CASCADE,
    voted_lao_chao_feng INTEGER REFERENCES game_players(id) ON DELETE SET NULL,
    voted_xu_yuan INTEGER REFERENCES game_players(id) ON DELETE SET NULL,
    voted_fang_zhen INTEGER REFERENCES game_players(id) ON DELETE SET NULL,
    created_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(game_id, player_id)
);

CREATE INDEX identification_votes_game_id_idx ON identification_votes(game_id);
CREATE INDEX identification_votes_player_id_idx ON identification_votes(player_id);

-- ==========================================
-- 第三部分：插入遊戲角色資料
-- ==========================================

ALTER TABLE games ADD COLUMN IF NOT EXISTS seating_mode text NOT NULL DEFAULT 'random'
    CHECK (seating_mode IN ('random', 'manual'));
ALTER TABLE games ADD COLUMN IF NOT EXISTS seat_order json;
-- 再玩一局接續的上一局；一般房間為 NULL
ALTER TABLE games ADD COLUMN IF NOT EXISTS rematch_of uuid REFERENCES games(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS games_rematch_of_idx ON games(rematch_of);

CREATE TABLE IF NOT EXISTS game_discussion_notes (
    id serial PRIMARY KEY,
    game_id uuid NOT NULL REFERENCES games(id) ON DELETE CASCADE,
    round_id integer NOT NULL REFERENCES game_rounds(id) ON DELETE CASCADE,
    owner_player_id integer NOT NULL REFERENCES game_players(id) ON DELETE CASCADE,
    subject_player_id integer NOT NULL REFERENCES game_players(id) ON DELETE CASCADE,
    artifact_claims json NOT NULL DEFAULT '{}',
    claimed_attacked boolean NOT NULL DEFAULT false,
    claimed_unable boolean NOT NULL DEFAULT false,
    alignment text NOT NULL DEFAULT 'unknown'
        CONSTRAINT discussion_notes_alignment_check CHECK (alignment IN ('good', 'unknown', 'bad')),
    role_guess text
        CONSTRAINT discussion_notes_role_guess_check
        CHECK (role_guess IN ('許愿', '方震', '老朝奉', '藥不然')),
    memo text NOT NULL DEFAULT '' CHECK (length(memo) <= 500),
    version integer NOT NULL DEFAULT 1 CHECK (version > 0),
    updated_at timestamp NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS discussion_notes_owner_subject_round_idx
    ON game_discussion_notes(round_id, owner_player_id, subject_player_id);

INSERT INTO roles (name, camp, skill, can_check_artifact, can_swap, can_check_people, can_attack, can_block, can_fool) VALUES
('許愿', 'good', '{"checkArtifact": 2}'::jsonb, true, false, false, false, false, true),
('方震', 'good', '{"checkPeople": 1}'::jsonb, false, false, true, false, false, true),
('黃煙煙', 'good', '{"checkArtifact": 1}'::jsonb, true, false, false, false, false, true),
('木戶加奈', 'good', '{"checkArtifact": 1}'::jsonb, true, false, false, false, false, true),
('老朝奉', 'bad', '{"checkArtifact": 1, "swap": 1}'::jsonb, true, true, false, false, false, false),
('藥不然', 'bad', '{"checkArtifact": 1, "attack": 1}'::jsonb, true, false, false, true, false, false),
('鄭國渠', 'bad', '{"checkArtifact": 1, "block": 1}'::jsonb, true, false, false, false, true, false),
('姬云浮', 'good', '{"checkArtifact": 1}'::jsonb, true, false, false, false, false, false);

-- ==========================================
-- 驗證資料
-- ==========================================
SELECT 'Database initialized successfully!' as status;
SELECT '總共 ' || COUNT(*) || ' 個角色已創建' as roles_status FROM roles;
SELECT id, name, camp FROM roles ORDER BY camp, id;

-- ==========================================
-- 測試使用者資料
-- ==========================================
-- 測試使用者已移至獨立檔案：migrations/init_test_users.sql
-- 僅在開發/測試環境執行該檔案
-- 生產環境請勿執行
