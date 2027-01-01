import { sql } from 'drizzle-orm';
import { gamePlayers } from './db/schema';

/** 離線時間由資料庫記錄與比較，避免各程序的時鐘不同。正式伺服器的寫法見 scripts/production-server.js。 */
export const DB_NOW = sql`NOW()`;

/** 從在線變離線時重新起算；原本就離線時保留起算時間。 */
export const OFFLINE_SINCE = sql`CASE WHEN ${gamePlayers.isOnline} THEN NOW() ELSE COALESCE(${gamePlayers.offlineSince}, NOW()) END`;
