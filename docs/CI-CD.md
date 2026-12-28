# CI/CD 設定指南

本專案使用 GitHub Actions 實現自動化 CI/CD 流程。

## 📋 目錄

- [CI 流程](#ci-流程)
- [CD 流程](#cd-流程)
- [環境變數設定](#環境變數設定)
- [部署步驟](#部署步驟)
- [手動觸發部署](#手動觸發部署)
- [安全最佳實踐](#安全最佳實踐)

## 🔄 CI 流程

當 Pull Request 指向 `dev` 或 `main` 時，會自動執行以下檢查：

### 1. 程式碼檢查 (Lint)

- ESLint 程式碼品質檢查
- Prettier 程式碼格式檢查
- TypeScript 類型檢查

### 2. 單元測試

- 執行 Vitest 單元測試
- 確保所有單元測試通過

### 3. API 測試

- 使用 PostgreSQL 服務
- 執行所有 API 端點測試
- 驗證後端功能

### 4. E2E Smoke 測試

- 使用 Playwright 執行快速瀏覽器 smoke 測試
- 完整 8 人三回合流程保留為本機／人工驗證，避免拖慢每個 PR

### 5. 建置檢查

- 確保應用程式可以成功建置
- 驗證 Docker 映像可以正確建置

## 🚀 CD 流程

當版本化 Release／Hotfix PR 合併到 `main` 後，會依序執行發布與部署：

Release 與 Hotfix 共用版本配置鎖。建立 Release 前會確認 `dev` 已包含最新 `main`；ready Hotfix 會搶占進行中的 Release PR，先重新開啟並保留其 durable request，再移除舊 Release branch。Hotfix 完成並同步回 `dev` 後，原 Release request 會依新版本基線重新建立，避免緊急修復被失敗的 Release 卡住或兩個 PR 配置到相同版本。

### 部署步驟

1. **建置 Docker 映像**
   - 建立 ARM64 映像（正式主機的架構）
   - 推送到 GHCR：`ghcr.io/ppuff1988/moa`
   - App 標記為 `latest`、`vX.Y.Z` 和完整 commit SHA，Worker 使用 `worker` 開頭的對應標籤

2. **部署到伺服器**
   - 確認映像不登入也能下載
   - 驗證 tag、package 版本與 SHA 一致
   - 經 Cloudflare Tunnel 以 SSH 要求主機安裝指定版本
   - 主機備份資料庫、執行 migration、啟動新版

3. **健康檢查**
   - 主機等網站與寄信程式都通過健康檢查，失敗時退回前一版
   - 從外部網址再確認一次

4. **通知**
   - 發送部署結果到 Telegram

## 🔐 環境變數設定

正式站的設定與密鑰（資料庫、JWT、Google、SMTP）只放在主機的 `/etc/moa/platform.env`，**不要存到 GitHub**。

**設定位置**：Settings > Secrets and variables > Actions（Repository），以及 Settings > Environments > `production`。

| 名稱                                                      | 級別         | 類型     | 用途                                                         |
| --------------------------------------------------------- | ------------ | -------- | ------------------------------------------------------------ |
| `PAT`                                                     | Repository   | Secret   | 自動建立分支／PR、標籤與觸發後續 workflow                    |
| `CLAUDE_CODE_OAUTH_TOKEN`                                 | Repository   | Secret   | AI Review                                                    |
| `TELEGRAM_BOT_TOKEN`、`TELEGRAM_CHAT_ID`                  | Repository   | Secret   | 測試失敗與部署通知                                           |
| `TEST_DB_*`、`TEST_JWT_SECRET`                            | Repository   | Secret   | 選填。CI 的暫時資料庫，未設定時用預設值                      |
| `DEPLOY_HOST`、`DEPLOY_SSH_KEY`、`DEPLOY_SSH_KNOWN_HOSTS` | `production` | Secret   | 連到主機，產生方式見[正式環境部署](PRODUCTION-DEPLOYMENT.md) |
| `CF_ACCESS_CLIENT_ID`、`CF_ACCESS_CLIENT_SECRET`          | `production` | Secret   | 通過 Cloudflare Access                                       |
| `DEPLOY_USER`、`DEPLOY_URL`                               | `production` | Variable | 部署帳號與網站網址                                           |

- 推送映像使用內建的 `GITHUB_TOKEN`，不需另外設定。GHCR 套件的 visibility 必須是 **Public**（改成公開後不能改回私有）；不是時，部署會在動到主機前停止，改好後重新執行失敗的工作即可。
- `production` 保留 **Required reviewers** 與只允許受保護分支的限制。

**設定 Telegram Bot（用於部署通知）**：

1. **建立 Telegram Bot**：
   - 在 Telegram 中搜尋 `@BotFather`
   - 發送 `/newbot` 指令
   - 依照指示設定 Bot 名稱和使用者名稱
   - 複製得到的 **Bot Token**（格式：`123456789:ABCdefGHIjklMNOpqrsTUVwxyz`）

2. **取得 Chat ID**：

   **方法 1：使用 Bot 取得個人 Chat ID**
   - 搜尋 `@userinfobot` 或 `@getmyid_bot`
   - 開啟對話即可看到你的 Chat ID

   **方法 2：取得群組 Chat ID**
   - 將你的 Bot 加入群組
   - 在群組中發送任意訊息
   - 在瀏覽器訪問：`https://api.telegram.org/bot<YOUR_BOT_TOKEN>/getUpdates`
   - 在返回的 JSON 中找到 `"chat":{"id":-1001234567890}` 的值

   **方法 3：使用 curl 指令**

   ```bash
   # 將你的 Bot 加入群組後，在群組發送訊息，然後執行：
   curl https://api.telegram.org/bot<YOUR_BOT_TOKEN>/getUpdates
   ```

3. **測試通知**：
   ```bash
   # 測試發送訊息
   curl -X POST "https://api.telegram.org/bot<YOUR_BOT_TOKEN>/sendMessage" \
     -d "chat_id=<YOUR_CHAT_ID>" \
     -d "text=Test message from MOA"
   ```

> **💡 提示**：
>
> - Chat ID 可以是個人（正整數）或群組/頻道（負整數）
> - 記得給 Bot 在群組中的發言權限
> - 建議建立一個專門的部署通知頻道或群組
