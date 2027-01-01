# 古董局中局｜非官方桌遊輔助網站（MOA）

[![CI](https://github.com/ppuff1988/moa/actions/workflows/ci-test.yml/badge.svg?event=pull_request)](https://github.com/ppuff1988/moa/actions/workflows/ci-test.yml)
[![最新版本](https://img.shields.io/github/v/release/ppuff1988/moa?label=%E7%89%88%E6%9C%AC)](https://github.com/ppuff1988/moa/releases/latest)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENCE)

用瀏覽器就能玩的「古董局中局」輔助網站，支援 6～8 人，面對面或遠端都可以使用。

**開始遊戲：[moa.sportify.tw](https://moa.sportify.tw)** ・ [遊戲規則](docs/RULE.md) ・ [更新公告](https://moa.sportify.tw/updates)

## 為什麼做這個網站

官方 App 停止更新後，許多玩家改用微信小程序，但有些地區無法註冊微信，也有人不想為了玩遊戲註冊。這個由愛好者製作的非營利專案，讓大家打開瀏覽器就能玩。

「古董局中局」是網站與安裝後的顯示名稱，MOA 是專案的開發代號。

## 功能

- **完整三輪遊戲**：角色技能、獸首鑑定、投票、鑑人與計分，進度即時同步。
- **房間設定**：自動或自行選擇角色、房主計票或線上投票、隨機或依現場座位，可分別設定。
- **分享房間**：把房間網址傳給朋友，登入後就能直接輸入密碼加入。
- **公開房**：出現在首頁，任何登入的玩家都能直接加入；固定使用自動分派角色、線上投票與隨機座位。
- **Discord 語音連結**：房主可附上自己的 Discord 邀請連結，只有房內玩家看得到。
- **斷線可返回**：切換 App 或網路中斷不會離開房間，重新連線後接續遊戲。
- **私人筆記**：記錄每位玩家的說法，只有自己看得到。
- **排行榜**：查看玩家與各角色的戰績。
- **帳號**：使用 Email 或 Google 登入。
- **三種語言**：繁體中文、簡體中文與英文。
- **可安裝到手機桌面**：做法見 [PWA 安裝指南](docs/PWA-INSTALL-GUIDE.md)。

網站不提供聊天，討論時請當面或使用外部語音，例如房主提供的 Discord。

## 本機開發

使用 SvelteKit、TypeScript、Socket.IO、PostgreSQL 與 Drizzle ORM。

### Dev Container（建議）

安裝 Docker 與 VS Code 的 Dev Containers 擴充套件，開啟專案後執行 `Dev Containers: Reopen in Container`。Node.js、PostgreSQL 與相依套件會自動準備好，步驟見[快速啟動](.devcontainer/QUICKSTART.md)。

### 直接在電腦上執行

需要 Node.js 24.24.0 以上的 24.x、npm 12.0.1 以上的 12.x，以及 Docker（用來執行 PostgreSQL 16）。

```bash
git clone https://github.com/ppuff1988/moa.git
cd moa
npm ci

cp .env.example .env        # 修改 JWT_SECRET 與 POSTGRES_PASSWORD
docker compose up -d db     # 只啟動資料庫
npm run db:migrate
npm run dev                 # http://localhost:5173
```

- 想一個人測試整場遊戲，執行 `npm run bots`，見[陪玩](docs/DEVELOPMENT-TOOLS.md#陪玩自動玩家)。
- Google 登入與寄信是選用功能，分別見 [Google OAuth 設定](docs/GOOGLE-OAUTH-SETUP.md)與[郵件隊列](docs/EMAIL-QUEUE-GUIDE.md)。
- 環境變數的完整清單在 [`.env.example`](.env.example)。

### 檢查與測試

```bash
npm run lint
npm run check
npm run test:unit -- --run
npm run test:api:auto             # 自動啟動測試服務
npm run test:e2e:smoke            # 主要流程的瀏覽器測試
npm run test:e2e:full-game        # 8 人全程操作畫面玩完兩局，約 6 分鐘，CI 不會執行
```

API 與瀏覽器測試會寫入資料，請先將 `DATABASE_URL` 指向獨立的測試資料庫。其他指令見[開發工具](docs/DEVELOPMENT-TOOLS.md)。

## 發布與部署

Pull request 通過檢查後合併到 `main`，**合併不會上線**。維護者手動執行 `Release` 並核准後，才會建置映像、備份資料庫並更新正式站；新版沒有通過健康檢查時會退回前一版。

流程見 [CI/CD](docs/CI-CD.md)，主機設定見[正式環境部署](docs/PRODUCTION-DEPLOYMENT.md)。

## 文件

| 主題     | 文件                                                                                                                                                           |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 遊戲     | [規則](docs/RULE.md)、[排行榜](docs/LEADERBOARD.md)                                                                                                            |
| 開發     | [分支與 PR 流程](docs/WORKFLOWS.md)、[介面風格](docs/STYLE.md)、[本機 HTTPS](docs/HTTPS-DEVELOPMENT-SETUP.md)、[AI 代理指南](AGENTS.md)                        |
| 網站功能 | [PWA](docs/PWA.md)、[SEO](docs/SEO-AEO.md)                                                                                                                     |
| 維運     | [CI/CD](docs/CI-CD.md)、[部署](docs/PRODUCTION-DEPLOYMENT.md)、[Telegram 通知](docs/TELEGRAM-BOT-SETUP.md)                                                     |
| 設計紀錄 | [座位與私人筆記](docs/development/discussion-notes-plan.md)、[空房間終止](docs/development/empty-room-termination.md)、[多語系](docs/development/i18n-plan.md) |

## 參與

問題與建議請開 [Issue](https://github.com/ppuff1988/moa/issues)。要修改程式，請從 `main` 建立分支並向 `main` 開 pull request，標題使用 [Conventional Commits](docs/WORKFLOWS.md) 格式。

## 授權與聲明

程式碼以 [MIT](LICENCE) 授權。

本網站是愛好者製作的非官方、非營利專案，與「古董局中局」的原作及發行者無關。若有版權或智慧財產權疑慮，請透過 [Issue](https://github.com/ppuff1988/moa/issues) 聯絡，我們會盡快處理。
