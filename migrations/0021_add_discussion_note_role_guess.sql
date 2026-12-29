-- 私人筆記可猜測玩家的角色；未猜測時為 NULL。
-- 先套用 schema 再啟動新版服務，舊版服務可繼續讀寫其他筆記欄位。
ALTER TABLE game_discussion_notes
    ADD COLUMN IF NOT EXISTS role_guess text
    CONSTRAINT discussion_notes_role_guess_check
        CHECK (role_guess IN ('許愿', '方震', '老朝奉', '藥不然'));
