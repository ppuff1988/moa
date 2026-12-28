#!/bin/bash
# 在 Ubuntu 容器裡執行 setup-host.sh，再用真的 SSH 確認部署金鑰只能執行 moa-deploy <版本>。
# shellcheck disable=SC2016
set -uo pipefail
failures=0
check() { if [[ $2 == "$3" ]]; then echo "ok    $1"; else echo "FAIL  $1：得到「$2」，應為「$3」"; failures=$((failures + 1)); fi; }
export DEBIAN_FRONTEND=noninteractive
(apt-get update && apt-get install -y --no-install-recommends openssh-server openssh-client sudo) > /tmp/apt.log 2>&1 || { tail /tmp/apt.log; exit 1; }

cp -R /deploy /tmp/deploy
ssh-keygen -qt ed25519 -N '' -f /tmp/key
check '不是公鑰時拒絕' "$(bash /tmp/deploy/setup-host.sh 2>&1 <<< 'command="x" ssh-ed25519 AAAA')" '沒有收到 SSH 公鑰'
bash /tmp/deploy/setup-host.sh < /tmp/key.pub > /dev/null || { echo 'FAIL  setup-host.sh'; exit 1; }
echo keep >> /etc/moa/platform.env
bash /tmp/deploy/setup-host.sh < /tmp/key.pub > /dev/null
check '重複執行保留設定檔' "$(tail -1 /etc/moa/platform.env)" keep
check '設定檔只有 root 能讀' "$(stat -c '%U %a' /etc/moa/platform.env)" 'root 600'

# 換成會印出收到參數的替身
printf '#!/bin/sh\nid -un; for a in "$@"; do echo "[$a]"; done\n' > /usr/local/sbin/moa-deploy
mkdir -p /run/sshd && /usr/sbin/sshd -p 2222
remote() { ssh -n -i /tmp/key -p 2222 -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null -o LogLevel=ERROR -o BatchMode=yes "$@" 2>&1; }
check '以 root 執行指定版本' "$(remote moa-deploy@localhost 1.7.0 | xargs)" 'root [1.7.0]'
# shellcheck disable=SC2016
check '其他指令只會變成一個參數' "$(remote moa-deploy@localhost '1.7.0; id $(id) "x"' | tail -1)" '[1.7.0; id $(id) "x"]'
check '沒有指令時不給終端機' "$(remote moa-deploy@localhost | xargs)" 'root []'
remote -N -L 9999:localhost:2222 -o ExitOnForwardFailure=yes moa-deploy@localhost & sleep 1
check '不能轉送連線' "$(timeout 2 bash -c 'head -c 3 < /dev/tcp/127.0.0.1/9999' 2> /dev/null)" ''
kill $! 2> /dev/null
check '部署帳號不能用 root 執行別的指令' "$(runuser -u moa-deploy -- sudo -n id > /dev/null 2>&1; echo $?)" 1
check '部署帳號不能改自己的公鑰檔' "$(runuser -u moa-deploy -- sh -c 'echo >> ~moa-deploy/.ssh/authorized_keys' > /dev/null 2>&1; echo $?)" 2
exit $((failures > 0))
