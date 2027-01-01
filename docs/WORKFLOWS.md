# 工作流程文檔

本文檔說明 MOA 專案的開發工作流程、分支策略、Git Hooks 和自動化流程（已與目前的 GitHub Actions 設定完全對齊）。

## 📋 目錄

- [分支策略](#分支策略)
- [開發工作流程](#開發工作流程)
- [Git Hooks](#git-hooks)
- [自動化流程](#自動化流程)
- [Commit 訊息規範](#commit-訊息規範)
- [Pull Request 流程](#pull-request-流程)
- [Code Review 指南](#code-review-指南)
- [發布流程](#發布流程)
- [前置設定與注意事項](#前置設定與注意事項)

## 🌳 分支策略

只有一個長期分支 `main`，所有修改都從它開分支，再以 PR 合併回來：

```
main ──●────●────●──── 累積修改 ───▶ 執行 Release ─▶ vX.Y.Z 上線
        ↖ feature/* ↗
```

- **`main`**：受保護，不可直接推送、刪除或 force push。合併**不會**自動上線，執行 `Release` 時才會把當下的內容發布成新版本。
- **工作分支**：命名為 `feature/功能描述`、`fix/問題描述` 等。緊急修正也走同一條路。
- 還不能上線的修改不要合併，留在分支或 draft PR，因為下一次發布會包含 `main` 上的所有內容。

## 🔄 開發工作流程

1. 從最新的 `main` 建立分支。
2. 提交變更，使用 Conventional Commits 格式；提交時會執行 pre-commit hooks。
3. 開 PR 到 `main`，標題使用 Conventional Commits 格式。它可能成為 squash commit 的標題，會影響自動判斷的版本號。
4. CI 與 AI Review 通過、討論都解決後，GitHub 會自動 squash 合併並刪除分支。要先保留不合併，請把 PR 設為 draft，或在 PR 頁面按 **Disable auto-merge**。

## 🪝 Git Hooks

本專案使用原生 Git hooks 管理，在提交與推送時自動執行品質檢查。

- **安裝 Hooks**: 執行 `npm install` 或手動執行 `bash install-hooks.sh`
- **Pre-commit**: Prettier 格式化、ESLint 檢查（僅針對 staged 檔）
- **Pre-push**: 已停用；既有工作區會在重新安裝 hooks 時移除殘留的 pre-push hook
- **繞過 Hooks**（僅緊急）: 使用 `--no-verify` 參數
- **Hooks 位置**: `.githooks/` 目錄（會在安裝時複製到 `.git/hooks/`）

## 🤖 自動化流程

以下說明與實際 workflow 檔案對應：

- `CI Test`：PR 的 lint、型別、單元、API、部署與 Playwright smoke 測試。完整 8 人三輪 E2E 不在每次 CI 執行。
- `AI Review`：`CI Test` 全部成功後執行，為目前 PR SHA 回報必過項目 `ai-review`。規則見下方「AI Review 規則」。
- `Auto Merge`：替 repository owner 開的 PR 開啟 GitHub 內建的自動合併，實際合併由 GitHub 在條件都符合後執行。
- `Release`：手動執行。決定版本並建立標籤 → 建置映像 → 核准後部署 → 建立 GitHub Release，步驟見[發布流程](#發布流程)。
- `CD`：部署一個已建置的版本，由 `Release` 呼叫，也可以手動執行來改裝先前的版本。

Ruleset 要求 PR、`lint`、`test-unit`、`test-api`、`ai-review` 與 conversation resolution。`test-deploy` 失敗時 AI Review 不會執行，所以同樣無法合併。

### AI Review 規則

| Codex                              | Claude   | `ai-review` |
| ---------------------------------- | -------- | ----------- |
| 沒有問題                           | 不執行   | 通過        |
| 發現問題                           | 不執行   | 擋下        |
| 沒有完成（例如沒有啟動、額度用完） | 沒有問題 | 通過        |
| 沒有完成                           | 發現問題 | 擋下        |
| 沒有完成                           | 沒有完成 | 擋下        |

- Codex 若已開始審查，會先等它完成，最多 10 分鐘；仍未完成才執行 Claude。Codex 預設只在 PR 建立或轉為 ready 時審查，之後推送的 commit 若沒有留言 `@codex review`，會由 Claude 審查。
- Claude 的結果會留言在 PR，每個 PR 只保留一則並更新為最新 commit；沒有執行時不新增留言，只把既有留言更新為「未執行」。
- 修正問題後推送新 commit 會重新審查。若沒有完成（額度用完、token 失效）或結果有誤，重新執行該 commit 的 `CI Test` 即可再審一次。
- 審查標準在 `.github/ai-review/prompt.md`，判定規則在 `.github/ai-review/gate.cjs`。兩者與 workflow 都固定使用 `main` 上的版本，修改後要合併到 `main` 才會生效。
- 讀取 PR 內容的 job 只有唯讀權限，Claude 沒有 shell 與網路工具。外部 fork 的 PR 不會審查，因此無法自動通過。
- `CLAUDE_CODE_OAUTH_TOKEN` 由 `claude setup-token` 產生，使用 Claude 訂閱額度，有效期一年。到期後以 `gh secret set CLAUDE_CODE_OAUTH_TOKEN` 更新。

## 📝 Commit 訊息規範

本專案遵循 [Conventional Commits](https://www.conventionalcommits.org/) 規範。

格式：

```
<類型>[可選的範圍]: <描述>

[可選的正文]

[可選的頁腳]
```

常見類型：`feat`、`fix`、`docs`、`style`、`refactor`、`perf`、`test`、`build`、`ci`、`chore`、`revert`

- 若有不相容變更，請在訊息中加入 `BREAKING CHANGE:` 或在類型後加上 `!`

## 🔍 Pull Request 流程

- PR 標題應遵循 Conventional Commits 格式
- PR 描述應包含變更說明、相關 Issue、變更類型、檢查清單、測試說明、必要截圖
- PR 審核流程：
  1. 創建 PR
  2. 自動檢查（CI 需通過）
  3. 人工審核（審核規則由 Branch protection 定義）
  4. 合併：條件符合後自動 squash 合併

## 👀 Code Review 指南

檢查項目（節選）：

- 程式碼品質：易讀、命名清晰、無重複、符合規範
- 功能正確性：符合需求、邏輯正確、邊界條件完善
- 測試：覆蓋足夠、案例合理、可通過
- 安全性：資料保護、避免注入、權限檢查
- 效能：查詢與資源使用合理
- 文檔：README/API/註釋更新

## 🚦 發布流程

發布前，若有玩家會注意到的新功能或修正，先在 `src/lib/content/updates.ts` 最前面新增一筆更新公告，填寫預計版本、日期與三種語言的內容，隨一般 PR 合併到 `main`。純內部調整不需要新增。

1. 在 Actions 的 `Release` 按 **Run workflow**，分支保持 `main`，選擇版本增量：

   | 選項    | 結果                                                                             |
   | ------- | -------------------------------------------------------------------------------- |
   | `auto`  | 依上次發布後的 commit 判斷：有不相容變更升 major、有 `feat` 升 minor、其餘 patch |
   | `patch` | 1.7.0 → 1.7.1                                                                    |
   | `minor` | 1.7.0 → 1.8.0                                                                    |
   | `major` | 1.7.0 → 2.0.0                                                                    |

2. 映像建好後，執行頁面會列出這一版的修改，並等待核准 `production`。核准後才會更新正式站。
3. 主機備份資料庫、更新並檢查新版，失敗時自動退回前一版。成功後建立 GitHub Release，並只保留最近五個；git tag 與映像不會刪除，仍可退回更早的版本。

中途失敗時，修正外部原因後按 **Re-run failed jobs**，會沿用同一個版本與 commit。需要改程式時，合併修正後重新執行 `Release`，會使用下一個版本號；沒有上線的版本號會跳過，不重複使用。

要回到先前的版本，從 `main` 手動執行 `CD` 並填版本號。資料庫不會跟著退回，因此 migration 必須保持向後相容。

版本以 git tag 為準，`package.json` 的 `version` 固定為 `0.0.0`，不需要修改。

## 🔧 前置設定與注意事項

- GitHub Actions 權限（必要）：
  - Repository → Settings → Actions → General → Workflow permissions
  - 勾選「Read and write permissions」，並建議勾選「Allow GitHub Actions to create and approve pull requests」
- Secrets/Variables：
  - 映像：推送到 `ghcr.io/ppuff1988/moa`（僅 ARM64），使用內建的 `GITHUB_TOKEN`，不需另外設定；套件的 visibility 必須是 Public，正式主機才能不登入下載
  - 部署：`DEPLOY_HOST`、`DEPLOY_SSH_KEY`、`DEPLOY_SSH_KNOWN_HOSTS`、`CF_ACCESS_*`（Secrets），以及 `DEPLOY_USER`、`DEPLOY_URL`（Variables）
  - App 的設定與密鑰只放在正式主機，見[正式環境部署](PRODUCTION-DEPLOYMENT.md)
  - AI Review：`CLAUDE_CODE_OAUTH_TOKEN`（Secret）
  - 通知：`TELEGRAM_BOT_TOKEN`（Secret）、`TELEGRAM_CHAT_ID`（Secret）
- `PAT`（Secret）：建立版本標籤與開啟自動合併。內建的 `GITHUB_TOKEN` 不能處理修改過 workflow 的 commit
- Repository → Settings → General 需啟用 **Allow auto-merge** 與 **Automatically delete head branches**
- 避免使用 `[skip ci]` / `[ci skip]`：
  - 這會讓 PR 的 `CI Test` 不執行，必過項目不會回報，因此無法合併

---

最後更新: 2026-12-28
