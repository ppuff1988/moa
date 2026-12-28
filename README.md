# 古董局中局｜非官方桌遊輔助網站（MOA）

[![CI](https://github.com/ppuff1988/moa/actions/workflows/ci-test.yml/badge.svg?event=pull_request)](https://github.com/ppuff1988/moa/actions/workflows/ci-test.yml)
[![CD](https://github.com/ppuff1988/moa/actions/workflows/cd.yml/badge.svg)](https://github.com/ppuff1988/moa/actions/workflows/cd.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Node.js Version](https://img.shields.io/badge/node-24.24.0%20LTS-brightgreen)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue)](https://www.typescriptlang.org/)
[![SvelteKit](https://img.shields.io/badge/SvelteKit-5-orange)](https://kit.svelte.dev/)
[![Docker](https://img.shields.io/badge/Docker-ready-blue)](https://www.docker.com/)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](https://github.com/ppuff1988/moa/pulls)
[![GitHub issues](https://img.shields.io/github/issues/ppuff1988/moa)](https://github.com/ppuff1988/moa/issues)
[![GitHub last commit](https://img.shields.io/github/last-commit/ppuff1988/moa)](https://github.com/ppuff1988/moa/commits/main)

## 🎮 立即開始遊戲

🌐 **線上版本**: [https://moa.sportify.tw](https://moa.sportify.tw)

無需安裝，打開瀏覽器即可開始遊戲！

> 對外網站名稱與 PWA 安裝名稱統一為「古董局中局」；MOA 為本專案的開發代號。

## 📖 關於本專案

本專案為「**古董局中局**」桌遊的線上版本。這是一個由愛好者自發開發的專案，起源於官方 App 停止更新後，許多玩家轉而使用微信小程序，但面臨以下問題：

- 🚫 部分地區用戶無法註冊微信帳號
- 🔐 不願意註冊微信或被隱私政策困擾
- 🌐 希望有更開放、更便利的遊玩方式
- 📱 順便試試看 Vibe Coding

因此，本專案採用現代 Web 技術重新打造，讓所有玩家都能輕鬆享受這款精彩的策略桌遊。

### 💡 專案目標

- ✨ **無障礙遊玩**：只需瀏覽器，無需下載 App 或註冊微信
- 🎮 **完整遊戲體驗**：還原桌遊的核心玩法與策略樂趣
- 🌍 **開放原始碼**：社群驅動，歡迎所有人貢獻與改進
- 🚀 **現代化技術**：快速、穩定、易於擴展

### 🙋 歡迎參與

這是一個由社群推動的專案，我們非常歡迎：

- 🐛 回報問題與 Bug
- 💡 提供功能建議
- 🔧 提交程式碼改進
- 📝 完善文件說明
- 🎨 優化使用者體驗

讓我們一起打造更好的遊戲體驗！

## ✨ 特色功能

- 🎮 即時多人遊戲
- 🎭 完整角色技能系統
- 🏺 獸首收集機制
- 🔐 安全身份驗證（Email/密碼 + Google OAuth）
- 📊 遊戲房間管理
- 💬 遊戲內聊天
- 🐳 支援 Docker 部署
- 🔑 一鍵 Google 登入
- 📱 **PWA 支援** - 可安裝到桌面，安裝後顯示名稱為「古董局中局」

## 🚀 快速開始

### 遊戲玩法

想了解遊戲規則與玩法？請參考：

📖 **[遊戲規則說明](docs/RULE.md)**

### 💻 開發環境設定

#### 方法一：使用 Dev Container（推薦）

使用 VS Code Dev Container 可獲得開箱即用的完整開發環境，無需手動配置任何工具！

**優點**：

- ✅ 自動安裝所有相依套件
- ✅ 自動配置資料庫（PostgreSQL 16）
- ✅ 預先安裝所有 VS Code 擴充套件
- ✅ 一致的開發環境（跨 Windows/Mac/Linux）
- ✅ 隔離的開發環境，不污染主機系統

**快速開始**：

1. 安裝 [Docker Desktop](https://www.docker.com/products/docker-desktop)
2. 安裝 [VS Code Dev Containers 擴充套件](https://marketplace.visualstudio.com/items?itemName=ms-vscode-remote.remote-containers)
3. 在 VS Code 中開啟專案
4. 按 `F1`，選擇 `Dev Containers: Reopen in Container`
5. 等待容器建構完成（首次約 5-10 分鐘）

📖 **詳細指南**：

- [Dev Container 快速啟動](.devcontainer/QUICKSTART.md)
- [完整使用文件](.devcontainer/README.md)
- [設定檔案說明](.devcontainer/CONFIGURATION.md)

#### 方法二：本地開發環境

如果你偏好傳統的本地開發環境設定：

**必要條件**：

- Node.js 24.24.0 以上（限 24.x LTS）
- PostgreSQL 14+
- npm 或 pnpm

**設定步驟**：

```bash
# 1. Clone 專案
git clone https://github.com/ppuff1988/moa.git
cd moa

# 2. 安裝相依套件
npm install

# 3. 設定環境變數
cp .env.example .env
# 編輯 .env 填入必要設定

# 4. 啟動資料庫（使用 Docker）
npm run db:start

# 5. 執行資料庫遷移
npm run db:migrate

# 6. 啟動開發伺服器
npm run dev
```

## 🐳 簡易部署

### 使用 Docker Compose（推薦）

```bash
# 1. Clone 專案
git clone https://github.com/ppuff1988/moa.git
cd moa

# 2. 設定環境變數
cp .env.example .env
# 編輯 .env 填入必要設定
```

#### 環境變數說明

複製 `.env.example` 後，請編輯 `.env` 檔案並設定以下必要參數：

**資料庫配置**

- `POSTGRES_USER`: 資料庫使用者名稱（預設: `moa_user`）
- `POSTGRES_PASSWORD`: 資料庫密碼（**請務必修改**）
- `POSTGRES_DB`: 資料庫名稱（預設: `moa_db`）
- `POSTGRES_HOST`: 資料庫主機（本地開發: `localhost`，Docker: `db`）
- `POSTGRES_PORT`: 資料庫埠號（預設: `5432`）

**應用程式配置**

- `NODE_ENV`: 執行環境（`development` / `production`）
- `PORT`: 應用程式埠號（預設: `5173`）
- `SOCKET_PORT`: WebSocket 埠號（預設: `5173`）

**JWT 配置**

- `JWT_SECRET`: JWT 密鑰（**請務必修改為複雜的隨機字串**）
- `JWT_EXPIRES_IN`: Token 有效期限（預設: `30d`）

**Google OAuth 配置（選用）**

如果想啟用 Google 一鍵登入功能，需要設定以下參數：

- `GOOGLE_CLIENT_ID`: Google OAuth 用戶端 ID
- `GOOGLE_CLIENT_SECRET`: Google OAuth 用戶端密鑰
- `GOOGLE_REDIRECT_URI`: OAuth 回調網址（本地: `http://localhost:5173/auth/google/callback`）

> 📖 **詳細設定步驟**：請參考 [Google OAuth 設定指南](docs/GOOGLE-OAUTH-SETUP.md)

**映像（生產部署用）**

- `APP_IMAGE`、`WORKER_IMAGE`: GHCR 上的版本化映像，例如 `ghcr.io/ppuff1988/moa:v1.2.3`、`ghcr.io/ppuff1988/moa:worker-v1.2.3`

> ⚠️ **安全提醒**：在生產環境中，請務必修改 `POSTGRES_PASSWORD` 和 `JWT_SECRET` 為強密碼！

```bash
# 3. 啟動服務
docker-compose up -d

# 4. 查看服務狀態
docker-compose ps

# 5. 查看日誌
docker-compose logs -f
```

服務啟動後，訪問 http://localhost:5173 即可開始遊戲！

### 停止服務

```bash
docker-compose down
```

### 生產環境部署

詳細的生產環境部署步驟，請參考：

📖 **[生產環境部署指南](docs/PRODUCTION-DEPLOYMENT.md)**

## 🔄 CI/CD 自動化流程

本專案採用 GitHub Actions 實現完整的 CI/CD 流程，確保程式碼品質並自動部署到生產環境。

### 持續整合（CI）

當 Pull Request 指向 `dev` 或 `main` 時，會自動執行：

- ✅ **程式碼檢查**：ESLint + Prettier + TypeScript 類型檢查
- ✅ **API 測試**：完整的後端 API 測試
- ✅ **建置檢查**：確保應用程式可以成功建置
- ✅ **E2E Smoke**：執行快速 Playwright 瀏覽器測試（完整 8 人三回合不在 CI 執行）

### 持續部署（CD）

當版本化 `release/v*` 或 `hotfix/*` PR 合併到 `main` 後，會依序觸發發布與部署：

- 🚀 **固定版本部署**：部署 Git tag、commit SHA 與 Docker image 完全一致的版本
- 🏥 **健康檢查**：自動驗證服務是否正常運行
- 💬 **Telegram 通知**：即時通知發布與部署結果

repository owner 從 `main` 手動執行 `Prepare Release` 時，選擇的版本增量會先保存成綁定原始 workflow run 的 `release-request` Issue，再由單一版本協調器依序處理。Release PR 與完成標記會綁定精確 commit SHA；即使 GitHub Actions 取代同 concurrency group 的 pending run，發布請求仍可安全地從 repository state 恢復。

### 工作流程

```
Versioned PR merged to main
    ↓
📦 CI Release: 建置不可變 Docker 映像與 tag
    ↓
✅ 映像與 tag 驗證完成
    ↓
🚀 CD: 自動部署到生產環境
    ↓
🏥 健康檢查
    ↓
✅ 部署完成
```

### 手動部署

除了自動部署，也可以在 GitHub Actions 的 `CD` 頁面從 `main` 手動選擇已發布版本部署。

詳細設定請參考：📖 **[CI/CD 設定指南](docs/CI-CD.md)**

## 📚 完整文件

- [AI 開發協作指南](AGENTS.md) - 專案結構、驗證指令、遊戲資料界線與開發慣例
- 📖 [遊戲規則說明](docs/RULE.md) - 遊戲玩法與規則
- 🛠️ [開發工具與腳本指南](docs/DEVELOPMENT-TOOLS.md) - NPM Scripts、Makefile、Shell 腳本使用說明
- 🔄 [工作流程說明](docs/WORKFLOWS.md) - Git 工作流程與開發規範
- 📝 [討論與私人筆記實作計畫](docs/development/discussion-notes-plan.md) - 隨機／現場座位、行動與發言順序、手機私人筆記
- 🌐 [多語系實作計畫](docs/development/i18n-plan.md) - 繁中、簡中與英文的顯示層設計、修改範圍與階段
- 🚀 [生產環境部署](docs/PRODUCTION-DEPLOYMENT.md) - 部署到生產環境
- 🔄 [CI/CD 設定](docs/CI-CD.md) - 自動化流程設定
- 📧 [郵件隊列系統](docs/EMAIL-QUEUE-GUIDE.md) - 郵件服務與隊列管理（使用 pg-boss）
- 📱 [Telegram Bot 設定](docs/TELEGRAM-BOT-SETUP.md) - 設定部署通知機器人
- 🎨 [程式碼風格指南](docs/STYLE.md) - 開發規範
- 📲 [PWA 功能說明](docs/PWA.md) - Progressive Web App 安裝與使用指南

### 📧 關於郵件隊列系統

本專案使用 **pg-boss** 管理郵件發送隊列，所有郵件相關的資料表由 pg-boss 自動管理，您不需要手動創建任何 email queue 相關的表。

**重要說明**：

- ✅ pg-boss 會自動在您的 PostgreSQL 資料庫中創建所需的表（在 `pgboss` schema 下）
- ✅ 您的 `migrations/` 資料夾中不應包含 email queue 相關的 SQL
- ✅ 只需確保 `DATABASE_URL` 配置正確，pg-boss 會處理其他一切

詳細說明請參考：[郵件隊列系統完整指南](docs/EMAIL-QUEUE-GUIDE.md)

## 🤝 貢獻指南

我們歡迎各種形式的貢獻！

### 如何貢獻

1. **Fork** 本專案
2. 建立你的功能分支 (`git checkout -b feature/AmazingFeature`)
3. 提交你的修改 (`git commit -m 'Add some AmazingFeature'`)
4. 推送到分支 (`git push origin feature/AmazingFeature`)
5. 開啟 **Pull Request**

### 回報問題

發現 Bug 或有建議？請到 [Issues](https://github.com/ppuff1988/moa/issues) 頁面回報：

- 🐛 **Bug 回報**：描述問題與重現步驟
- 💡 **功能建議**：說明你希望的功能
- ❓ **使用問題**：尋求幫助與支援

## 📝 授權

本專案採用 MIT 授權條款 - 詳見 [LICENCE](LICENCE) 文件

## 🙏 致謝

- 感謝所有貢獻者的付出
- 感謝「古董局中局」原作提供的精彩遊戲設計
- 感謝開源社群提供的優秀工具與框架

## ⚖️ 免責聲明

本專案為非營利的愛好者自發開發專案，旨在讓更多玩家能夠享受「古董局中局」桌遊的樂趣。

如有任何版權或智慧財產權相關問題，請透過以下方式聯繫我們，我們會立即處理：

📧 **聯絡信箱**: [GitHub Issues](https://github.com/ppuff1988/moa/issues)

## 📧 聯絡方式

- **問題回報**: [GitHub Issues](https://github.com/ppuff1988/moa/issues)
- **討論交流**: [GitHub Discussions](https://github.com/ppuff1988/moa/discussions)

---

⭐ 如果這個專案對你有幫助，請給我們一個 Star！

Made with ❤️ by MOA Community
