#!/bin/bash
# 依最新的版本標籤與之後的 commit 算出下一個版本，輸出不含 v 的版本號。
#   next-version.sh <auto|patch|minor|major>
# 版本以 git tag 為準，package.json 的 version 沒有使用。
set -euo pipefail

bump=${1:-auto}
fail() { echo "::error::$*" >&2; exit 1; }

latest=$(git tag --list 'v*' | { grep -E '^v[0-9]+\.[0-9]+\.[0-9]+$' || true; } | sort -V | tail -n 1)
[[ -n $latest ]] || fail "找不到任何版本標籤"
git merge-base --is-ancestor "$latest" HEAD || fail "$latest 不在目前的分支上"
[[ $(git rev-list --count "$latest..HEAD") != 0 ]] \
  || fail "$latest 之後沒有新的修改。若要繼續未完成的發布，請重新執行那一次的失敗工作"

if [[ $bump == auto ]]; then
  subjects=$(git log --format=%s "$latest..HEAD")
  if grep -qE '^[a-z]+(\([^)]+\))?!:' <<< "$subjects" \
    || git log --format=%b "$latest..HEAD" | grep -E '^BREAKING[ -]CHANGE:' > /dev/null; then
    bump=major
  elif grep -qE '^feat(\([^)]+\))?:' <<< "$subjects"; then
    bump=minor
  else
    bump='patch'
  fi
fi

IFS=. read -r major minor patch <<< "${latest#v}"
case $bump in
  major) echo "$((major + 1)).0.0" ;;
  minor) echo "$major.$((minor + 1)).0" ;;
  patch) echo "$major.$minor.$((patch + 1))" ;;
  *) fail "不支援的版本增量：$bump" ;;
esac
