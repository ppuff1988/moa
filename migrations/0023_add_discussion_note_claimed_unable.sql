-- 私人筆記可記錄玩家自述「這一輪無法鑑定」，不指明獸首；與被攻擊擇一。
-- 先套用 schema 再啟動新版服務，舊版服務可繼續讀寫其他筆記欄位。
ALTER TABLE game_discussion_notes
    ADD COLUMN IF NOT EXISTS claimed_unable boolean NOT NULL DEFAULT false;
