#!/bin/bash
# 測試部署、資料搬移與主機設定：用真的 compose 檔與 PostgreSQL，在獨立的 Docker 裡執行，不影響這台電腦的服務。
set -euo pipefail
cd "$(dirname "$0")/../.."
name=moa-deploy-test-$$
trap 'docker rm -fv "$name-updates" "$name-failures" "$name-host" > /dev/null 2>&1 || true' EXIT

# 每組情境各用一個 Docker，同時執行
scenarios() {
  # 裡面的 ghcr.io 是自己的 registry，放測試用的假版本
  docker run -d --privileged --name "$name-$1" --add-host ghcr.io:127.0.0.1 -e DOCKER_TLS_CERTDIR= -v "$PWD:/repo:ro" \
    docker:29-dind --insecure-registry ghcr.io > /dev/null
  docker exec "$name-$1" apk add -q bash curl coreutils util-linux-misc findutils grep sed diffutils
  docker exec "$name-$1" bash /repo/deploy/tests/scenarios.sh "$1"
}
host() {
  docker run --rm --name "$name-host" -v "$PWD/deploy:/deploy:ro" ubuntu:24.04 bash /deploy/tests/host.sh
}
docker pull -q docker:29-dind > /dev/null
scenarios updates & updates=$!
scenarios failures & failures=$!
host & host=$!
result=0
wait $updates || result=1
wait $failures || result=1
wait $host || result=1
exit $result
