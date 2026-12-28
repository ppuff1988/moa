#!/bin/bash
# 在正式主機安裝一個版本：下載 → 備份 → 停止舊服務 → migration → 啟動 → 檢查，失敗時退回前一版。
# 以 root 執行，安裝為 /usr/local/sbin/moa-deploy。由 GitHub Actions（cd.yml）呼叫，或在主機上執行：
#   sudo moa-deploy 1.7.0
# 單引號裡的 $POSTGRES_* 由容器內的 shell 展開
# shellcheck disable=SC2016,SC2015
set -euo pipefail

image=ghcr.io/ppuff1988/moa
dir=/opt/moa
env=/etc/moa/platform.env
backups=/var/backups/moa
version=${1:-}

fail() { echo "部署失敗：$*" >&2; exit 1; }
step() { echo "── $*"; }
is_release() { [[ $1 =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; }

# 這個參數來自 SSH 連線，除了版本號一律拒絕。
is_release "$version" || { echo "用法：moa-deploy <版本>，例如 moa-deploy 1.7.0" >&2; exit 2; }

# 部署在自己的 session 執行：SSH 中途斷線時仍會做完，不會停在服務已關閉的狀態。
if [[ -z ${MOA_DEPLOY_DETACHED:-} ]]; then
  exec 9>/run/moa-deploy.lock
  flock -n 9 || fail "另一個部署正在進行"
  log=/var/log/moa-deploy.log
  : > "$log"
  chmod 600 "$log"
  MOA_DEPLOY_DETACHED=1 setsid bash "$0" "$version" >> "$log" 2>&1 < /dev/null &
  pid=$!
  tail -n +1 -f --pid="$pid" "$log" 9>&- || true
  wait "$pid"
  exit
fi

# compose <版本> <compose 檔> <參數>：指定的版本優先於設定檔的 IMAGE_TAG。
compose() { IMAGE_TAG=$1 docker compose --project-directory "$dir" --env-file "$env" -f "$2" "${@:3}"; }

[[ -f $env ]] || fail "找不到 $env"
previous=$(sed -n 's/^IMAGE_TAG=//p' "$env" | tr -d "\"'")
[[ $previous != "$version" ]] || step "目前已是 $version，重新安裝"

step "下載 $version"
docker pull -q "$image:v$version" > /dev/null || fail "找不到 $version 的映像，目前的版本沒有變動"
new=$(mktemp -d)
trap 'rm -rf "$new"' EXIT
for file in docker-compose.yml deploy.sh; do
  docker run --rm --entrypoint cat "$image:v$version" "/app/deploy/$file" > "$new/$file" \
    || fail "$version 不能用這個方式部署，目前的版本沒有變動"
done
# 安裝步驟由該版本自己決定，換用它帶來的程式繼續。
if [[ -z ${MOA_DEPLOY_HANDED_OVER:-} ]] && ! cmp -s "$new/deploy.sh" "$0"; then
  MOA_DEPLOY_HANDED_OVER=1 bash "$new/deploy.sh" "$version"
  exit
fi
compose "$version" "$new/docker-compose.yml" config -q || fail "platform.env 缺少設定，目前的版本沒有變動"
# 主機上已有的映像不再詢問 registry：Docker Hub 暫時故障時，不影響只更新 moa 的部署。
compose "$version" "$new/docker-compose.yml" pull -q --policy missing || fail "映像下載不完整，目前的版本沒有變動"

step "備份資料庫"
compose "$version" "$new/docker-compose.yml" up -d --wait db || fail "資料庫沒有正常啟動"
db() { compose "$version" "$new/docker-compose.yml" exec -T db sh -c "$1"; }
[[ $(db 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Atc "SELECT to_regclass('"'public.games'"') IS NOT NULL"') == t ]] \
  || fail "資料庫是空的，請先照 docs/PRODUCTION-DEPLOYMENT.md 匯入資料"
install -d -m 700 "$backups"
backup=$backups/$(date -u +%Y%m%dT%H%M%SZ)-before-$version.dump
(umask 077; db 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "$backup.part") \
  && db 'pg_restore -l > /dev/null' < "$backup.part" \
  || { rm -f "$backup.part"; fail "備份沒有成功，目前的版本沒有變動"; }
mv "$backup.part" "$backup"
find "$backups" -name '*-before-*.dump' | sort -r | tail -n +11 | xargs -r rm --

# start <版本> <compose 檔>：啟動並等到網站與寄信程式都通過健康檢查。
start() {
  # 每一步都接 return：這個函式在 if／|| 裡執行，set -e 不會生效。設定檔寫完整才換上。
  sed '/^IMAGE_TAG=/d' "$env" > "$env.new" && echo "IMAGE_TAG=$1" >> "$env.new" && chmod 600 "$env.new" \
    && mv "$env.new" "$env" && install -m 644 "$2" "$dir/docker-compose.yml" || return 1
  compose "$1" "$dir/docker-compose.yml" up -d --wait --wait-timeout "${MOA_DEPLOY_WAIT:-120}" app email-worker || return 1
  # 已在執行的 Tunnel 不動，否則會切斷正在進行的部署連線。
  compose "$1" "$dir/docker-compose.yml" up -d --no-recreate cloudflared
}

[[ ! -f $dir/docker-compose.yml ]] || cp "$dir/docker-compose.yml" "$new/previous.yml"
install -d "$dir"
# 重新安裝同一版時，只有原本就在執行的服務才值得恢復。
running=$(compose "$version" "$new/docker-compose.yml" ps -q --status running app)

update() {
  # 補修空局會誤判建立中的房間，必須在舊服務停止後執行。寄送中的郵件最多等 45 秒。
  compose "$version" "$new/docker-compose.yml" stop --timeout 45 app email-worker || return 1
  compose "$version" "$new/docker-compose.yml" run --rm -T migrate || return 1
  start "$version" "$new/docker-compose.yml"
}

step "更新 ${previous:-（首次安裝）} → $version"
if update; then
  # 用 mv 換上：直接覆寫會改到正在執行的程式。
  install -m 755 "$new/deploy.sh" /usr/local/sbin/moa-deploy.new
  mv /usr/local/sbin/moa-deploy.new /usr/local/sbin/moa-deploy
  # 只留這一版與可退回的前一版，避免舊映像占滿硬碟。
  docker image ls --format '{{.Repository}}:{{.Tag}}' "$image" \
    | grep -v -e ":v$version\$" -e ":worker-v$version\$" -e ":v${previous:-$version}\$" -e ":worker-v${previous:-$version}\$" \
    | xargs -r docker image rm > /dev/null || true
  step "完成：$version"
  exit 0
fi

compose "$version" "$new/docker-compose.yml" logs --tail 50 app email-worker || true
if ! is_release "$previous" || [[ ! -f $new/previous.yml || ($previous == "$version" && -z $running) ]]; then
  fail "沒有前一版可以退回，請連進主機處理；部署前的備份在 $backup"
fi
# migration 保持向後相容，所以資料庫結構更新後仍可退回。
step "退回 $previous"
start "$previous" "$new/previous.yml" || fail "退回 $previous 也沒有成功，請連進主機處理；部署前的備份在 $backup"
fail "$version 沒有通過檢查，已退回 $previous"
