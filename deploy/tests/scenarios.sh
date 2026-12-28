#!/bin/bash
# scenarios.sh <updates | failures>：由 run.sh 在獨立的 Docker 裡執行。假版本的行為與真的映像相同：網站與寄信程式有健康檢查，migrate 在資料庫留下紀錄。
set -uo pipefail
group=$1
until docker info > /dev/null 2>&1; do sleep 1; done
image=ghcr.io/ppuff1988/moa
env=/etc/moa/platform.env
export MOA_DEPLOY_WAIT=20
failures=0 output='' status=0

ok() { echo "ok    $1"; }
bad() { echo "FAIL  $1"; sed 's/^/      | /' <<< "$output"; failures=$((failures + 1)); }
# expect <說明> <結束碼> <輸出包含的文字>：檢查上一次部署
expect() { if [[ $status == "$2" && $output == *"$3"* ]]; then ok "$1"; else bad "$1（結束碼 $status）"; fi; }
check() { if [[ $2 == "$3" ]]; then ok "$1"; else output="得到：$2／應為：$3"; bad "$1"; fi; }
deploy() { output=$(moa-deploy "$@" 2>&1); status=$?; }
site() { curl -s -m 3 http://127.0.0.1:5173/version; }
tag() { sed -n 's/^IMAGE_TAG=//p' $env; }
psql() { docker exec moa-db-1 psql -U moa_user -d moa_db -qAtc "$1"; }
id_of() { docker inspect -f '{{.Id}}' "moa-$1-1"; }

docker run -q -d --name registry -p 80:5000 registry:3 > /dev/null
docker pull -q postgres:16-alpine > /dev/null

# release <版本> <網站啟動前> <寄信程式啟動前> <migration>
release() {
  local d; d=$(mktemp -d)
  mkdir -p "$d/deploy"
  cp /repo/deploy/docker-compose.yml /repo/deploy/deploy.sh "$d/deploy/"
  [[ -z ${extra_setting:-} ]] || sed -i "s/^      JWT_SECRET:.*/&\n      NEW: \${$extra_setting:?}/" "$d/deploy/docker-compose.yml"
  # 代替 node：migrate 執行時舊網站必須已停止
  cat > "$d/node" <<SH
#!/bin/sh
case "\$*" in
  *run-migrations.js*--repair-empty-games*)
    wget -q -T 2 -O /dev/null http://app:5173/version && { echo '舊網站還在執行'; exit 1; }
    ${4:-true} && psql "\$DATABASE_URL" -qc "INSERT INTO deployments VALUES ('$1')" ;;
  app) $2; mkdir -p /www/api; echo ok > /www/api/health; printf %s $1 > /www/version; trap 'exit 0' TERM; httpd -f -p 5173 -h /www & wait ;;
  worker) $3; touch /tmp/ready; trap 'exit 0' TERM; sleep infinity & wait ;;
esac
SH
  chmod +x "$d/node"
  docker build -q -t "$image:v$1" -f - "$d" > /dev/null <<'DOCKER'
FROM postgres:16-alpine
RUN apk add -q busybox-extras
WORKDIR /app
COPY deploy ./deploy
COPY node /usr/local/bin/
ENTRYPOINT []
CMD ["node", "app"]
DOCKER
  printf 'FROM %s\nHEALTHCHECK --interval=2s --retries=2 CMD test -f /tmp/ready\nCMD ["node", "worker"]\n' "$image:v$1" \
    | docker build -q -t "$image:worker-v$1" - > /dev/null
  for t in "v$1" "worker-v$1"; do docker push -q "$image:$t" > /dev/null; docker image rm "$image:$t" > /dev/null; done
}
release 1.0.0 true true
release 1.1.0 true true &
if [[ $group == updates ]]; then
  release 1.6.0 true true 'sleep 6' &
else
  release 1.2.0 true true false &
  release 1.3.0 true 'exit 1' &
  release 1.4.0 'exit 1' true &
  extra_setting=NEW_SETTING release 1.5.0 true true &
fi
wait $(jobs -p)

# 新主機：設定值含有 shell 與 compose 會解讀的字元
mkdir -p /etc/moa /opt/moa
cp /repo/deploy/docker-compose.yml /opt/moa/
install -m 755 /repo/deploy/deploy.sh /usr/local/sbin/moa-deploy
sed -e 's/^POSTGRES_USER=.*/&moa_user/; s/^POSTGRES_PASSWORD=.*/&secret/; s/^POSTGRES_DB=.*/&moa_db/' \
  -e 's|^DATABASE_URL=.*|&postgres://moa_user:secret@db:5432/moa_db|' \
  -e "/^\(TUNNEL_TOKEN\|JWT_SECRET\|GOOGLE_CLIENT\|SMTP_\)/s/=.*/='a\$b#c'/" /repo/deploy/platform.env.example > $env
chmod 600 $env

echo '# 搬移資料'
docker run -d --name moa_postgres_prod -e POSTGRES_USER=moa_user -e POSTGRES_PASSWORD=old -e POSTGRES_DB=moa_db postgres:16-alpine > /dev/null
for c in moa_app_prod moa_email_worker_prod; do docker run -d --restart always --name $c postgres:16-alpine sh -c 'trap "exit 0" TERM; sleep infinity & wait' > /dev/null; done
until docker exec moa_postgres_prod pg_isready -q -h 127.0.0.1 -U moa_user; do sleep 1; done
old() { docker exec -i -e PGOPTIONS="-c client_min_messages=warning" moa_postgres_prod psql -U moa_user -d moa_db -q -v ON_ERROR_STOP=1 "$@" > /dev/null; }
old < /repo/migrations/init_database.sql
old -c "CREATE TABLE deployments (version text); CREATE SCHEMA pgboss; CREATE TABLE pgboss.job (id int); INSERT INTO pgboss.job SELECT generate_series(1, 7);
  INSERT INTO users (email, password_hash, nickname) SELECT 'u' || n || '@example.com', 'x', '玩家' || n FROM generate_series(1, 500) n"
transfer() { output=$(bash /repo/deploy/transfer-data.sh "$@" 2>&1); status=$?; }

if [[ $group == updates ]]; then
deploy 1.0.0
expect '資料庫是空的時候不部署' 1 '請先照 docs/PRODUCTION-DEPLOYMENT.md 匯入資料'
transfer export /tmp/rehearsal
expect '試跑匯出' 0 'public.users 500'
check '試跑時舊網站照常運作' "$(docker inspect -f '{{.State.Running}}' moa_app_prod)" true
transfer import /tmp/rehearsal
expect '匯入並核對筆數' 0 '筆數都相同'
old -c "INSERT INTO users (email, password_hash, nickname) VALUES ('late@example.com', 'x', '最後加入')"
transfer export-final /tmp/final
expect '正式匯出' 0 'public.users 501'
check '舊網站與寄信程式已停止，重開機也不會啟動' \
  "$(docker inspect -f '{{.State.Running}} {{.HostConfig.RestartPolicy.Name}}' moa_app_prod moa_email_worker_prod | xargs)" 'false no false no'
cp -r /tmp/final /tmp/damaged && echo x >> /tmp/damaged/moa.dump
transfer import /tmp/damaged
expect '損壞的匯出檔不匯入' 1 '在傳輸時損壞'
check '原本的資料還在' "$(psql 'SELECT count(*) FROM users')" 500
transfer import /tmp/final
expect '再次匯入會取代試跑資料' 0 '筆數都相同'
check '最後一筆資料與中文都在' "$(psql "SELECT nickname FROM users WHERE email = 'late@example.com'")" 最後加入
check '自動編號接續' "$(psql "INSERT INTO users (email, password_hash, nickname) VALUES ('new@example.com', 'x', 'new') RETURNING id > (SELECT max(id) FROM users)")" t

echo '# 部署'
deploy 1.0.0
expect '首次安裝' 0 '完成：1.0.0'
check '網站是新版' "$(site)" 1.0.0
check '設定原樣傳給網站' "$(docker exec moa-app-1 printenv JWT_SECRET)" 'a$b#c'
check '只有主機自己連得到' "$(docker ps --format '{{.Ports}}' --filter name=moa- | tr -d ' ' | tr , '\n' | grep -e '->')" '127.0.0.1:5173->5173/tcp'
tunnel=$(id_of cloudflared) database=$(id_of db)
deploy 1.1.0
expect '更新' 0 '完成：1.1.0'
check '網站是新版' "$(site) $(tag)" '1.1.0 1.1.0'
check 'Tunnel 與資料庫沒有重建' "$(id_of cloudflared) $(id_of db)" "$tunnel $database"
check '設定檔權限不變' "$(stat -c %a $env)" 600
backup=$(ls /var/backups/moa/*-before-1.1.0.dump)
check '備份可以讀取，且只有 root 能讀' "$(docker exec -i moa-db-1 pg_restore -l < "$backup" | grep -c 'TABLE DATA public users') $(stat -c %a "$backup")" '1 600'

# 連線中斷：前景程式被結束，部署仍要做完
setsid moa-deploy 1.6.0 > /dev/null 2>&1 & front=$!
sleep 1
deploy 1.0.0
expect '同時只能有一個部署' 1 '另一個部署正在進行'
until grep -q '更新 1.1.0' /var/log/moa-deploy.log; do sleep 0.2; done
kill -KILL -- "-$front" # 結束整個連線的程序群組
for _ in $(seq 60); do grep -q '完成：1.6.0' /var/log/moa-deploy.log && break; sleep 1; done
check 'SSH 斷線後部署仍會完成' "$(site) $(tag)" '1.6.0 1.6.0'
deploy 1.1.0
expect '可以指定舊版本退回' 0 '完成：1.1.0'
check '只留目前與前一版的映像' "$(docker image ls --format '{{.Tag}}' $image | sort | xargs)" 'v1.1.0 v1.6.0 worker-v1.1.0 worker-v1.6.0'

else
transfer export /tmp/old
transfer import /tmp/old
deploy 1.0.0
deploy 1.1.0
expect '準備執行中的 1.1.0' 0 '完成：1.1.0'

deploy 1.2.0
expect 'migration 失敗時退回' 1 '已退回 1.1.0'
check '舊版恢復運作' "$(site) $(tag)" '1.1.0 1.1.0'
deploy 1.3.0
expect '寄信程式無法啟動時退回' 1 '已退回 1.1.0'
deploy 1.4.0
expect '網站無法啟動時退回' 1 '已退回 1.1.0'
check '舊版恢復運作' "$(site) $(tag)" '1.1.0 1.1.0'

psql 'ALTER TABLE deployments RENAME TO moved'
deploy 1.1.0
expect '重新安裝同一版失敗時恢復原服務' 1 '已退回 1.1.0'
check '網站恢復運作' "$(site) $(tag)" '1.1.0 1.1.0'
psql 'ALTER TABLE moved RENAME TO deployments'

app=$(id_of app)
deploy 1.5.0
expect '缺少新設定時不部署' 1 '缺少設定'
deploy 9.9.9
expect '沒有這個版本' 1 '找不到 9.9.9'
for bad in '' 'v1.1.0' '1.1.0; id' '../1.1.0' $'1.1.0\nx'; do deploy "$bad"; expect "拒絕參數「${bad//$'\n'/\\n}」" 2 '用法'; done
check '以上都沒有動到執行中的網站' "$(id_of app)" "$app"
fi

echo "$group：失敗 $failures 項"
exit $((failures > 0))
