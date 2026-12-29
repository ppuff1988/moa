# 郵件隊列系統 - 完整指南

> **使用技術**: pg-boss + PostgreSQL + TypeScript  
> **完成日期**: 2025-11-06  
> **狀態**: ✅ 已測試並可使用

---

## 📋 目錄

1. [快速開始](#-快速開始)
2. [Docker 部署](#-docker-部署)
3. [在代碼中使用](#-在代碼中使用)
4. [命令參考](#-命令參考)
5. [配置說明](#️-配置說明)
6. [監控與管理](#-監控與管理)
7. [故障排除](#-故障排除)

---

## 🚀 快速開始

### 方式一：本地開發

```powershell
# 1. 查看隊列狀態
npm run queue:status

# 2. 發送測試郵件
npm run queue:test your-email@example.com

# 3. 啟動 Worker
npm run worker:email
```

### 方式二：使用 Docker

```powershell
# 啟動所有服務（包含 email-worker）
docker compose up -d

# 查看 worker 日誌
docker logs -f moa_email_worker

# 停止服務
docker compose down
```

### ✅ 驗證系統是否正常運作

**步驟 1: 確認 Worker 正在運行**

```powershell
# 檢查容器狀態
docker ps | findstr worker

# 應該看到:
# moa_email_worker   Up X seconds
```

**步驟 2: 發送測試郵件**

```powershell
npm run queue:test test@example.com

# 應該看到:
# ✅ 郵件已加入隊列
# 任務 ID: xxx-xxx-xxx
```

**步驟 3: 驗證 Worker 處理**

```powershell
# 查看 worker 日誌（等待 3-5 秒）
docker logs moa_email_worker --tail 10

# 應該看到:
# 📮 處理郵件任務 [...]: 發送給 test@example.com
# ✅ 郵件發送成功
# ✅ 郵件任務 [...] 處理成功
```

**步驟 4: 確認任務完成**

```powershell
npm run queue:status

# 應該看到已完成增加，待處理與失敗為 0
```

**🎉 如果以上步驟都正常，系統已完全串起來！**

---

## 💾 資料庫架構說明

### ⚠️ 重要：pg-boss 自動管理資料表

**pg-boss 會在 PostgreSQL 中自動創建和管理自己的資料表**，您**不需要**手動創建任何 email queue 相關的表。

#### pg-boss 自動創建的表

當您第一次啟動 worker 或調用 `getEmailQueue()` 時，pg-boss 會自動在資料庫中創建以下表：

- `pgboss.version` - 版本管理
- `pgboss.job` - 儲存所有任務
- `pgboss.schedule` - 排程任務
- `pgboss.subscription` - 訂閱管理
- `pgboss.archive` - 已完成的任務歸檔

#### 您需要做什麼？

**什麼都不用！** 只需要：

1. ✅ 確保 `DATABASE_URL` 配置正確
2. ✅ 確保 PostgreSQL 資料庫正在運行
3. ✅ pg-boss 會自動處理其他一切

#### 驗證 pg-boss 表是否已創建

```powershell
# 連接到資料庫
docker exec -it moa_postgres psql -U moa_user -d moa_db

# 查看 pgboss schema 中的表
\dt pgboss.*

# 應該看到:
#  pgboss | archive      | table | moa_user
#  pgboss | job          | table | moa_user
#  pgboss | schedule     | table | moa_user
#  pgboss | subscription | table | moa_user
#  pgboss | version      | table | moa_user

# 退出
\q
```

#### 不要在 migration 中創建這些表

❌ **錯誤做法**：

```sql
-- 不要這樣做！
CREATE TABLE pgboss.job (...);
CREATE TABLE email_queue (...);
```

✅ **正確做法**：

- 讓 pg-boss 自動管理
- 您的 migration 只需要包含應用程式相關的表（users, games, roles 等）

---

## 🐳 Docker 部署

### Docker Compose 配置

確保 `docker-compose.yml` 包含 email-worker 服務：

```yaml
services:
  email-worker:
    build:
      context: .
      dockerfile: Dockerfile
      target: worker
    container_name: moa_email_worker
    restart: unless-stopped
    depends_on:
      - db
    env_file:
      - .env
    environment:
      - NODE_ENV=development
      - DATABASE_URL=${DATABASE_URL}
      - SMTP_HOST=${SMTP_HOST}
      - SMTP_PORT=${SMTP_PORT}
      - SMTP_SECURE=${SMTP_SECURE}
      - SMTP_USER=${SMTP_USER}
      - SMTP_PASSWORD=${SMTP_PASSWORD}
```

### Docker 命令

```powershell
# 啟動（開發環境）
docker compose up -d

# 查看 worker 狀態
docker ps | findstr worker

# 查看 worker 日誌
docker logs -f moa_email_worker

# 重啟 worker
docker restart moa_email_worker

# 停止所有服務
docker compose down
```

---

## 💻 在代碼中使用

### 範例 1：發送單封郵件

```typescript
import { queueEmail } from '$lib/server/email-queue';

const jobId = await queueEmail({
	to: 'user@example.com',
	subject: '歡迎加入古董局中局',
	html: '<h1>歡迎！</h1><p>感謝您的註冊。</p>',
	text: '歡迎！感謝您的註冊。'
});

if (jobId) {
	console.log('✅ 郵件已加入隊列，任務 ID:', jobId);
}
```

### 範例 2：密碼重置郵件

```typescript
import { queuePasswordResetEmail } from '$lib/server/email';

// 使用隊列發送（推薦）
const jobId = await queuePasswordResetEmail(email, resetToken, baseUrl);

// 或使用直接發送（舊方式）
const success = await sendPasswordResetEmail(email, resetToken, baseUrl);
```

第四個參數可指定信件語言（`zh-TW`、`zh-CN`、`en`），省略時使用繁體中文。請求處理程式以 `parseLocale(cookies.get(LOCALE_COOKIE))` 取得使用者選擇的語言。信件文字在 `email.ts` 的 `emailTexts`。

### 範例 3：批量發送

```typescript
import { queueEmailBatch } from '$lib/server/email-queue';

const emails = users.map((user) => ({
	to: user.email,
	subject: '系統維護通知',
	html: `<p>親愛的 ${user.username}，系統將於今晚進行維護...</p>`,
	text: `親愛的 ${user.username}，系統將於今晚進行維護...`
}));

await queueEmailBatch(emails);
console.log(`✅ ${emails.length} 封郵件已加入隊列`);
```

### 範例 4：在 API 路由中使用

```typescript
// src/routes/api/user/register/+server.ts
import { json } from '@sveltejs/kit';
import { queueEmail } from '$lib/server/email-queue';

export const POST: RequestHandler = async ({ request }) => {
	const { email, username } = await request.json();

	// ... 創建用戶邏輯 ...

	// 發送歡迎郵件（非阻塞）
	await queueEmail({
		to: email,
		subject: '歡迎加入',
		html: `<h1>歡迎 ${username}！</h1>`,
		text: `歡迎 ${username}！`
	});

	// 立即返回，不等待郵件發送
	return json({ success: true, message: '註冊成功' });
};
```

---

## 📝 命令參考

### 隊列管理

```powershell
# 查看隊列狀態
npm run queue:status

# 將失敗 (failed) 的任務再寄送一次
npm run queue:retry

# 刪除失敗 (failed) 紀錄；加上 --dry-run 只預覽筆數
npm run queue:clear -- --dry-run
npm run queue:clear

# 取消尚未寄出的郵件 (created、retry)；不加 --yes 只預覽筆數
npm run queue:cancel
npm run queue:cancel -- --yes

# 發送測試郵件
npm run queue:test [email]
```

各指令影響的任務狀態：

| 狀態        | 意義                   | `queue:retry` | `queue:clear` | `queue:cancel` |
| ----------- | ---------------------- | ------------- | ------------- | -------------- |
| `created`   | 等待寄送               | —             | —             | 取消           |
| `retry`     | 寄送失敗，等待自動重試 | —             | —             | 取消           |
| `active`    | 寄送中                 | —             | —             | —              |
| `completed` | 已寄出                 | —             | —             | —              |
| `cancelled` | 已取消                 | —             | —             | —              |
| `failed`    | 已用完重試次數         | 再寄送一次    | 刪除紀錄      | —              |

取消後，收件者不會收到那些郵件，包含驗證信與重設密碼信。每個指令都會回報實際筆數，執行失敗時退出碼為 1。

### Worker 管理

```powershell
# 啟動開發環境 Worker
npm run worker:email

# 啟動生產環境 Worker
npm run worker:email:prod
```

---

## ⚙️ 配置說明

### 環境變數

確保 `.env` 文件包含：

```env
# 資料庫
DATABASE_URL=postgresql://moa_user:moa_pass@localhost:5432/moa_db

# SMTP 配置
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@gmail.com
SMTP_PASSWORD=your-app-password
SMTP_FROM_EMAIL=your-email@gmail.com
SMTP_FROM_NAME=古董鑑真局｜古董局中局
```

### 隊列配置

在 `src/lib/server/email-queue.ts` 中：

```typescript
{
  retryLimit: 5,            // 失敗重試 5 次
  retryDelay: 60,           // 重試延遲 60 秒
  retryBackoff: true,       // 使用指數退避
  expireInSeconds: 7200,    // 2 小時後過期
  retentionSeconds: 172800  // 待寄郵件保留 48 小時
}
```

### Worker 配置

在 `src/lib/server/email-worker.ts` 中：

```typescript
{
  batchSize: 1,                // 一次一封，不可調高
  pollingIntervalSeconds: 1    // 每秒檢查新任務
}
```

pg-boss 以批次為單位標記成功或失敗。一批多封時，其中一封失敗會讓同批已寄出的郵件再寄一次，因此固定一次一封。

### 健康檢查與關機

- Worker 註冊完成後，每 10 秒查詢一次隊列，成功才更新心跳檔。容器的 `HEALTHCHECK` 執行 `scripts/email-worker-health.js`，心跳超過 45 秒沒更新即為 `unhealthy`。SMTP 設定錯誤不會影響健康狀態，請看失敗任務數。
- 收到 `SIGTERM` 或 `SIGINT` 時停止取件，最多等 30 秒讓寄送中的郵件完成，其餘留在隊列。`docker-compose.yml`、`deploy/docker-compose.yml` 的 `stop_grace_period` 與 `deploy/deploy.sh` 的 `stop --timeout` 必須大於這個時間。

### 調整效能

需要更高吞吐量時增加 Worker，不要調高 `batchSize`。

---

## 📊 監控與管理

### 查看隊列狀態

**命令行**:

```powershell
npm run queue:status
```

**API 端點**:

```powershell
curl http://localhost:5173/api/email-queue/status
```

**回應範例**:

```json
{
	"success": true,
	"data": {
		"created": 5,
		"retry": 0,
		"active": 2,
		"completed": 40,
		"cancelled": 0,
		"failed": 1,
		"total": 48
	}
}
```

### 監控 Worker

**Docker 環境**:

```powershell
# 查看日誌
docker logs -f moa_email_worker

# 查看狀態
docker ps | findstr worker
```

### 設置警報

```typescript
import { getQueueStatus } from '$lib/server/email-queue';

// 定期檢查隊列狀態
setInterval(async () => {
	const status = await getQueueStatus(); // 無法取得時會拋出錯誤

	if (status.created > 100) {
		console.warn('⚠️ 警告：待處理任務超過 100 個！');
		// 發送警報郵件或通知
	}
}, 60000); // 每分鐘檢查一次
```

---

## 🐛 故障排除

### 問題 1: Worker 無法啟動

**錯誤**: `DATABASE_URL 未正確配置`

**解決方案**:

```powershell
# 檢查資料庫是否運行
docker ps | findstr postgres

# 檢查環境變數
type .env | findstr DATABASE_URL

# 啟動資料庫
docker compose up -d db
```

### 問題 2: 郵件沒有發送

**檢查清單**:

1. Worker 是否正在運行？

   ```powershell
   docker ps | findstr worker
   ```

2. 查看隊列狀態

   ```powershell
   npm run queue:status
   ```

3. 檢查 Worker 日誌

   ```powershell
   docker logs moa_email_worker
   ```

4. 檢查 SMTP 配置
   ```powershell
   npm run test:smtp
   ```

### 問題 3: 任務一直失敗

**常見原因**:

- SMTP 認證失敗
- 郵件格式錯誤
- SMTP 伺服器限制

**解決步驟**:

```powershell
# 1. 查看失敗任務日誌
docker logs moa_email_worker | findstr "失敗"

# 2. 測試 SMTP 連接
npm run test:smtp

# 3. 修正後，將失敗的郵件再寄送一次
npm run queue:retry

# 4. 不需要補寄時，刪除失敗紀錄（待寄郵件不受影響）
npm run queue:clear
```

### 問題 4: 任務積壓

**症狀**: `npm run queue:status` 顯示大量待處理任務

**解決方案**:

先確認 Worker 正在運行且 SMTP 正常。仍不夠快時再多啟動一個 Worker（容器名稱是固定的，不能用 `--scale`）：

```powershell
npm run worker:email
```

### 問題 5: Docker 容器無法啟動

**檢查**:

```powershell
# 查看容器狀態
docker ps -a | findstr moa

# 查看容器日誌
docker logs moa_email_worker

# 重新構建並啟動
docker compose build email-worker
docker compose up -d email-worker
```

---

## 📈 效能對比

### 回應時間

| 場景       | 直接發送    | 使用隊列 | 提升       |
| ---------- | ----------- | -------- | ---------- |
| 單封郵件   | 1500-3000ms | 50-200ms | **15-30x** |
| 10 封郵件  | 15-30秒     | 1-2秒    | **15x**    |
| 100 封郵件 | 2.5-5分鐘   | 5-10秒   | **30x**    |

### 可靠性

| 特性       | 直接發送 | 使用隊列      |
| ---------- | -------- | ------------- |
| 失敗重試   | ❌ 無    | ✅ 自動 5 次  |
| 任務持久化 | ❌ 無    | ✅ 存在資料庫 |
| 錯誤追蹤   | ❌ 困難  | ✅ 完整日誌   |
| 併發控制   | ❌ 無    | ✅ 可配置     |

---

## 🎯 架構圖

```
┌─────────────────────────────────────────────────┐
│          SvelteKit 應用 (API Routes)             │
│                                                  │
│  ┌────────────────────────────────────────────┐ │
│  │ queueEmail()                               │ │
│  │ queuePasswordResetEmail()                  │ │
│  │ queueEmailBatch()                          │ │
│  └────────────────┬───────────────────────────┘ │
└───────────────────┼─────────────────────────────┘
                    │
                    ▼
┌─────────────────────────────────────────────────┐
│       pg-boss 郵件隊列 (PostgreSQL)              │
│                                                  │
│  ┌────────────────────────────────────────────┐ │
│  │ pgboss.job 表                              │ │
│  │ - 任務持久化                                │ │
│  │ - 自動重試                                  │ │
│  │ - 狀態追蹤                                  │ │
│  └────────────────┬───────────────────────────┘ │
└───────────────────┼─────────────────────────────┘
                    │
                    ▼
┌─────────────────────────────────────────────────┐
│     Email Worker (獨立進程/容器)                 │
│                                                  │
│  ┌────────────────────────────────────────────┐ │
│  │ 1. 從隊列取出任務 (一次一封)                │ │
│  │ 2. 調用 sendEmail()                        │ │
│  │ 3. 記錄成功/失敗                            │ │
│  │ 4. 失敗自動重試                             │ │
│  └────────────────┬───────────────────────────┘ │
└───────────────────┼─────────────────────────────┘
                    │
                    ▼
┌─────────────────────────────────────────────────┐
│          SMTP 伺服器 (Gmail/其他)                │
│                                                  │
│              實際發送郵件                         │
└─────────────────────────────────────────────────┘
```

---

## ✅ 檢查清單

### 首次部署

- [ ] 已配置 `.env` 文件（DATABASE*URL, SMTP*\*）
- [ ] 資料庫正在運行
- [ ] 已安裝依賴 (`npm install`)
- [ ] Worker 可以啟動 (`npm run worker:email`)
- [ ] 測試郵件發送成功 (`npm run queue:test`)

### 生產部署

- [ ] 主機的 `/etc/moa/platform.env` 已填 `SMTP_*`（見[正式環境部署](PRODUCTION-DEPLOYMENT.md)）
- [ ] Worker 容器正常運行
- [ ] 設置了監控和警報
- [ ] 備份策略已就緒
