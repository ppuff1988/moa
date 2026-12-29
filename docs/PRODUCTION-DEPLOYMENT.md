# 正式環境部署

正式站在一台 ARM64 主機以 Docker Compose 執行。映像由 GitHub Actions 建置並存到 GHCR，主機不需要原始碼，也不對外開任何 port。

| 位置                                                      | 用途                                                                    |
| --------------------------------------------------------- | ----------------------------------------------------------------------- |
| [deploy/docker-compose.yml](../deploy/docker-compose.yml) | 服務定義：資料庫、網站、寄信程式、Cloudflare Tunnel                     |
| [deploy/deploy.sh](../deploy/deploy.sh)                   | 安裝一個版本，主機上的名稱是 `moa-deploy`                               |
| [deploy/setup-host.sh](../deploy/setup-host.sh)           | 主機設定（一次），也用來更換部署金鑰                                    |
| [deploy/transfer-data.sh](../deploy/transfer-data.sh)     | 從舊主機搬移資料庫                                                      |
| [deploy/tests/](../deploy/tests/)                         | 部署、搬移與主機設定的測試：`deploy/tests/run.sh`，在獨立的 Docker 執行 |
| 主機 `/etc/moa/platform.env`                              | 所有設定與密鑰（root、權限 600），不進 git，GitHub 也不持有             |
| 主機 `/opt/moa/docker-compose.yml`                        | 目前版本的服務定義，由部署程式更新，不要手動修改                        |
| 主機 `/var/backups/moa/`                                  | 每次部署前的資料庫備份，保留最近 10 份                                  |

## 部署新版

執行 `Release` 發版，核准後部署，流程見 [WORKFLOWS.md](WORKFLOWS.md#發布流程)。要改裝已發布的版本，從 `main` 手動執行 `CD` 並填版本號；不經過 GitHub 時，在主機執行 `sudo moa-deploy <版本>`，效果相同。

`moa-deploy` 依序執行：

1. 下載映像，換用該版本自帶的部署程式，檢查設定沒有缺少。
2. 備份資料庫。到這一步為止失敗，都不影響執行中的網站。
3. 停止網站與寄信程式，執行 migration 與空局補修。這段期間服務會短暫中斷。
4. 啟動新版，等網站與寄信程式都通過健康檢查。
5. 第 3、4 步失敗就自動退回前一版，但不還原資料庫，所以 migration 必須與前一版相容。

- SSH 中途斷線時部署仍會做完，結果在 `/var/log/moa-deploy.log`。
- 只能部署映像內含 `deploy/` 的版本；v1.6.1 與更早的版本不行。
- 新增必要的環境變數時，先加到主機的 `platform.env` 再發版，否則部署會在第 1 步停止。

## 對外連線與部署權限

- `cloudflared` 從主機主動連到 Cloudflare。網站只聽 `127.0.0.1:5173`，資料庫沒有開 port。**主機的 22 port 不必為了部署開放。**
- GitHub 部署時經 Cloudflare Access 與 Tunnel 連到主機的 SSH，使用 `moa-deploy` 帳號。這個帳號沒有 Docker 權限，它的金鑰只能執行 `moa-deploy <版本>`，不能開終端機、轉送連線或讀取設定。
- 不使用 self-hosted runner：這是公開 repository，外部的 pull request 可能在 runner 上執行程式。
- 部署不會重建執行中的 `cloudflared`，否則會切斷部署連線。更新它的版本時，在主機執行 `$C up -d cloudflared`（`$C` 見下方）。

GitHub 的 `production` environment 只需要：

| 名稱                                             | 類型     | 內容                               |
| ------------------------------------------------ | -------- | ---------------------------------- |
| `DEPLOY_HOST`                                    | Secret   | Tunnel 上的 SSH 主機名稱           |
| `DEPLOY_SSH_KEY`                                 | Secret   | `moa-deploy` 帳號的私鑰            |
| `DEPLOY_SSH_KNOWN_HOSTS`                         | Secret   | `DEPLOY_HOST` 的主機公鑰           |
| `CF_ACCESS_CLIENT_ID`、`CF_ACCESS_CLIENT_SECRET` | Secret   | Cloudflare Access 的 service token |
| `DEPLOY_USER`                                    | Variable | `moa-deploy`                       |
| `DEPLOY_URL`                                     | Variable | 網站網址，部署後從外部確認         |

### 請求次數限制

登入、註冊、寄送驗證信與重設密碼信，以及輸入房間密碼都有次數限制，超過時回傳 429。上限定義在 `src/lib/server/rate-limit.ts`，只在 `NODE_ENV=production` 生效。

- 來源 IP 取自 Cloudflare 的 `cf-connecting-ip`，因此對外流量必須經過 Cloudflare，不可直接公開 app 的 port。
- 次數存在 app 的記憶體，重新啟動後歸零；若改為執行多個 app，需要改用共用儲存。

## 主機設定（一次）

需要 Docker Engine 與 Compose 外掛。

1. **產生部署金鑰**（在自己的電腦），並把檔案傳到主機：

   ```sh
   ssh-keygen -t ed25519 -N '' -C moa-deploy -f moa-deploy.key
   ssh <新主機> mkdir -p /tmp/moa
   scp deploy/*.sh deploy/docker-compose.yml deploy/platform.env.example moa-deploy.key.pub <新主機>:/tmp/moa/
   ssh -t <新主機> 'sudo bash /tmp/moa/setup-host.sh < /tmp/moa/moa-deploy.key.pub'
   ```

2. **建立 Tunnel**：在 Cloudflare Zero Trust 依序操作。
   1. Access → Applications：替新的 SSH 主機名稱（例如 `moa-ssh.<網域>`，搬移時不能和舊主機使用的名稱相同）建立應用程式，政策的 Action 選 **Service Auth**，只允許 GitHub 使用的 service token。**先做這一步**，SSH 才不會有未受保護的時間。
   2. Networks → Tunnels：建立 `moa-production`，類型選 Cloudflared，複製 token。不需要照畫面安裝。
   3. 在這個 Tunnel 加入主機名稱：`moa-ssh.<網域>` → `ssh://127.0.0.1:22`。網站的網域等正式切換時再加。

3. **填寫設定**：`sudo vi /etc/moa/platform.env`。從舊主機搬移時沿用舊 `.env` 的值，尤其是 `JWT_SECRET`（換了所有玩家都要重新登入），再填入 `TUNNEL_TOKEN`。`IMAGE_TAG` 填即將安裝的版本，例如 `1.7.0`。
4. **啟動 Tunnel 與資料庫**：

   ```sh
   C="sudo docker compose --env-file /etc/moa/platform.env -f /opt/moa/docker-compose.yml"
   $C up -d --wait db && $C up -d cloudflared
   ```

5. **更新 GitHub** 的 `production` environment：`DEPLOY_HOST`、`DEPLOY_USER`（`moa-deploy`）、`DEPLOY_SSH_KEY`（`moa-deploy.key` 的內容），以及 `DEPLOY_SSH_KNOWN_HOSTS`。最後一項在主機產生：

   ```sh
   awk '{print "moa-ssh.<網域>", $1, $2}' /etc/ssh/ssh_host_ed25519_key.pub
   ```

   完成後刪除電腦上的私鑰檔。更換金鑰時重做第 1、5 步，舊金鑰會立即失效。

更新 GitHub 之後，新的部署就會到新主機；在此之前不要發版。

## 從舊主機搬移

第一個能裝在新主機的版本，是第一個包含 `deploy/` 的版本。發版到等待核准 `production` 時**先不要核准**，用這個版本完成下面的步驟。GHCR 套件第一次建立時是私有的，先到 Package settings 改成 Public。

### 1. 試跑

舊站照常運作，不影響玩家。

```sh
# 舊主機（先用 scp 把 deploy/transfer-data.sh 傳過去）
bash transfer-data.sh export ~/moa-rehearsal
# 把資料夾傳到新主機後，在新主機：
sudo bash /tmp/moa/transfer-data.sh import ~/moa-rehearsal
$C run --rm migrate
$C up -d --wait app        # 不要啟動 email-worker，否則會重複寄信
```

在自己的電腦執行 `ssh -L 5173:127.0.0.1:5173 <新主機>`，開啟 `http://localhost:5173`，確認可以用密碼登入並看到戰績。不要在試跑站註冊或重設密碼。Google 登入要等切換後才能測。

### 2. 正式切換

選沒有人在玩的時段。

1. 舊主機：`bash transfer-data.sh export-final ~/moa-final`。這會停止舊站，重開機也不會自動啟動。
2. 把資料夾傳到新主機，執行 `sudo bash /tmp/moa/transfer-data.sh import ~/moa-final`。各資料表筆數與舊主機完全相同才算成功，試跑的資料會被取代。
3. 在 GitHub 核准等待中的部署。它會安裝同一個版本並啟動所有服務，同時驗證整條部署流程。
4. 用 `ssh -L` 再確認一次網站正常。
5. Cloudflare：刪除網站網域原本的 DNS 紀錄，再到 `moa-production` 加入 `moa.sportify.tw` → `http://127.0.0.1:5173`。
6. 從外部確認首頁、密碼登入、Google 登入、註冊信與多人房間。

**第 5 步之前**都能放心回到舊站：執行 `export-final` 印出的指令即可。之後玩家的新資料只在新主機，回到舊站會遺失這些資料。

### 3. 收尾

觀察幾天沒問題後，刪除兩台主機上的匯出資料夾與舊主機的 `.env`、`/tmp/moa`，再停用舊主機。

## 日常維護

```sh
C="sudo docker compose --env-file /etc/moa/platform.env -f /opt/moa/docker-compose.yml"
$C ps                                   # 狀態
$C logs --tail 100 app email-worker     # 紀錄（每個容器最多保留 50 MB）
$C restart app                          # 重新啟動網站
$C exec db sh -c 'psql -U "$POSTGRES_USER" "$POSTGRES_DB"'
```

- 修改 `platform.env` 後執行 `$C up -d app email-worker` 才會生效。
- **不要執行 `down -v`**，它會刪除資料庫。
- 記憶體上限：資料庫與網站各 512 MB、寄信程式 256 MB、Tunnel 128 MB，避免影響同一台主機的其他服務。

### 還原備份

會取代目前的資料庫。先停止服務，還原後再部署一次相同版本：

```sh
$C stop app email-worker
$C exec -T db sh -c 'dropdb -U "$POSTGRES_USER" --maintenance-db=postgres --force "$POSTGRES_DB" && createdb -U "$POSTGRES_USER" --maintenance-db=postgres "$POSTGRES_DB"'
sudo cat /var/backups/moa/<檔名>.dump | $C exec -T db sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --no-owner --exit-on-error'
sudo moa-deploy <版本>
```

### 尚未處理

部署前的備份與資料庫在同一顆硬碟，主機損毀時會一起遺失。每日加密備份到主機以外的位置尚未設定。
