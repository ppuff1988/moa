-- 再玩一局：新局沿用原房號，並記住接續哪一局；一般房間為 NULL。
-- 先套用 schema 再啟動新版服務，舊版服務不讀寫此欄位。
ALTER TABLE games
    ADD COLUMN IF NOT EXISTS rematch_of uuid REFERENCES games(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS games_rematch_of_idx ON games(rematch_of);
