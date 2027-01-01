-- 房間邀請連結的代碼；第一次開啟邀請視窗時才產生，踢出玩家後清空並換新。
-- 先套用 schema 再啟動新版服務，舊版服務不會寫入這個欄位。
ALTER TABLE games
    ADD COLUMN IF NOT EXISTS invite_code text;

CREATE UNIQUE INDEX IF NOT EXISTS games_invite_code_idx ON games(invite_code);
