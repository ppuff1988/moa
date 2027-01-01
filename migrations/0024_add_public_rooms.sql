-- 公開房、Discord 語音連結、本房封鎖名單與離線起算時間。
-- 既有房間都是私人房，密碼不變；先套用 schema 再啟動新版服務，舊版服務可繼續讀寫。
ALTER TABLE games
    ADD COLUMN IF NOT EXISTS is_public BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS discord_invite_url TEXT,
    ADD COLUMN IF NOT EXISTS blocked_user_ids INTEGER[] NOT NULL DEFAULT '{}';

ALTER TABLE games ALTER COLUMN room_password DROP NOT NULL;

ALTER TABLE games DROP CONSTRAINT IF EXISTS games_room_access_check;
ALTER TABLE games ADD CONSTRAINT games_room_access_check CHECK (
    (is_public AND room_password IS NULL AND discord_invite_url IS NOT NULL)
    OR (NOT is_public AND room_password IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS games_public_waiting_idx
    ON games (created_at DESC)
    WHERE is_public AND status = 'waiting';

-- 最後一條連線斷開的時間；在線或舊資料為 NULL。
ALTER TABLE game_players ADD COLUMN IF NOT EXISTS offline_since TIMESTAMPTZ;

-- 上次填寫的 Discord 連結，下次建房自動帶入。
ALTER TABLE users ADD COLUMN IF NOT EXISTS default_discord_invite_url TEXT;
