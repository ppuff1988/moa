#!/bin/bash
# 在正式主機執行一次（root），從標準輸入讀取 GitHub 部署用的 SSH 公鑰。可重複執行，用來更換金鑰。
# 建立的 moa-deploy 使用者沒有 Docker 與設定檔的權限；這把金鑰只能執行 moa-deploy <版本>，不能開終端機或轉送連線。
set -euo pipefail
cd "$(dirname "$0")"
[[ $(id -u) == 0 ]] || { echo "請用 sudo 執行" >&2; exit 1; }
read -r key || true
[[ ${key:-} =~ ^(ssh-ed25519|ecdsa-sha2-nistp256|ssh-rsa)\ [A-Za-z0-9+/=]+(\ .*)?$ ]] || { echo "沒有收到 SSH 公鑰" >&2; exit 1; }

install -m 755 deploy.sh /usr/local/sbin/moa-deploy
install -d /opt/moa
[[ -f /opt/moa/docker-compose.yml ]] || install -m 644 docker-compose.yml /opt/moa/
install -d -m 700 /etc/moa
[[ -f /etc/moa/platform.env ]] || install -m 600 platform.env.example /etc/moa/platform.env

user=moa-deploy
id "$user" > /dev/null 2>&1 || useradd --system --create-home --shell /bin/sh "$user"
usermod -p '*' "$user" # 沒有密碼，但不鎖定帳號，否則 sshd 會拒絕金鑰登入
home=$(getent passwd "$user" | cut -d: -f6)
# 公鑰檔由 root 擁有，部署帳號不能替自己放寬限制。
install -d -m 755 "$home/.ssh"
# shellcheck disable=SC2016
printf 'restrict,command="sudo /usr/local/sbin/moa-deploy \\"$SSH_ORIGINAL_COMMAND\\"" %s\n' "$key" > "$home/.ssh/authorized_keys"
chown -R root:root "$home/.ssh"
chmod 644 "$home/.ssh/authorized_keys"

rule=$(mktemp)
echo "$user ALL=(root) NOPASSWD: /usr/local/sbin/moa-deploy" > "$rule"
visudo -cqf "$rule"
install -m 440 "$rule" /etc/sudoers.d/moa-deploy
rm "$rule"
echo "完成。接著填寫 /etc/moa/platform.env"
