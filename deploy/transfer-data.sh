#!/bin/bash
# 把資料庫從舊主機搬到新主機，步驟見 docs/PRODUCTION-DEPLOYMENT.md。每次匯出或匯入都會列出各資料表的筆數，兩邊必須完全相同。
#   舊主機：bash transfer-data.sh export <資料夾>          服務照常運作，用來試跑
#           bash transfer-data.sh export-final <資料夾>    先停止舊網站與寄信程式，正式切換用
#   新主機：sudo bash transfer-data.sh import <資料夾>     取代新主機上的 moa 資料庫
# 單引號裡的 $POSTGRES_* 由容器內的 shell 展開
# shellcheck disable=SC2016
set -euo pipefail

action=${1:-} folder=${2:-}
fail() { echo "失敗：$*" >&2; exit 1; }

# 各資料表筆數（含郵件佇列）
counts="SELECT format('%s.%s %s', table_schema, table_name,
    (xpath('/row/c/text()', query_to_xml(format('SELECT count(*) AS c FROM %I.%I', table_schema, table_name), false, true, '')))[1])
  FROM information_schema.tables
  WHERE table_type = 'BASE TABLE' AND table_schema NOT IN ('pg_catalog', 'information_schema') ORDER BY 1"

case $action in
  export | export-final)
    [[ -n $folder ]] || fail "請指定資料夾"
    db=${MOA_OLD_DB:-moa_postgres_prod} app=${MOA_OLD_APP:-moa_app_prod} worker=${MOA_OLD_WORKER:-moa_email_worker_prod}
    [[ ! -e $folder/moa.dump ]] || fail "$folder 已有匯出檔，請換一個資料夾"
    (umask 077; mkdir -p "$folder")
    if [[ $action == export-final ]]; then
      # 主機重開機時也不能自動啟動，否則會寄出重複的信，或讓玩家連到舊資料。
      docker update --restart=no "$app" "$worker" > /dev/null
      docker stop --time 45 "$app" "$worker" > /dev/null
      echo "舊網站已停止。要恢復舊站：docker update --restart=always $app $worker && docker start $app $worker"
    fi
    umask 077
    docker exec "$db" sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc --no-owner --no-privileges' > "$folder/moa.dump"
    docker exec -i "$db" sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1 -At' <<< "$counts" > "$folder/counts.txt"
    (cd "$folder" && sha256sum moa.dump > moa.dump.sha256)
    cat "$folder/counts.txt"
    echo "已匯出到 $folder"
    [[ $action == export-final ]] || echo "注意：網站仍在運作，筆數可能與匯出檔有些微差異；正式切換請用 export-final"
    ;;
  import)
    [[ -s $folder/moa.dump && -s $folder/counts.txt ]] || fail "$folder 沒有匯出檔"
    (cd "$folder" && sha256sum -c --quiet moa.dump.sha256) || fail "匯出檔在傳輸時損壞"
    version=$(sed -n 's/^IMAGE_TAG=//p' /etc/moa/platform.env)
    compose() { IMAGE_TAG=${version:-0.0.0} docker compose --env-file /etc/moa/platform.env -f /opt/moa/docker-compose.yml "$@"; }
    compose stop --timeout 45 app email-worker
    compose up -d --wait db
    db() { compose exec -T db sh -c "$1"; }
    # 即使匯入的對象不是空的，也留得住原本的資料。
    install -d -m 700 /var/backups/moa
    kept=/var/backups/moa/$(date -u +%Y%m%dT%H%M%SZ)-before-import.dump
    (umask 077; db 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "$kept")
    db 'dropdb -U "$POSTGRES_USER" --maintenance-db=postgres --force "$POSTGRES_DB" && createdb -U "$POSTGRES_USER" --maintenance-db=postgres "$POSTGRES_DB"'
    db 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --no-owner --no-privileges --exit-on-error' < "$folder/moa.dump"
    db 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -qc ANALYZE'
    db 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1 -At' <<< "$counts" > "$folder/counts-imported.txt"
    diff "$folder/counts.txt" "$folder/counts-imported.txt" || fail "筆數不同（左邊是舊主機）。原本的資料在 $kept"
    echo "已匯入，$(wc -l < "$folder/counts.txt") 個資料表的筆數都相同。網站與寄信程式尚未啟動"
    ;;
  *)
    sed -n '3,5p' "$0" | sed 's/^# *//' >&2
    exit 2
    ;;
esac
