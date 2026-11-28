#!/bin/sh
# 作業の区切りで実行する: テスト → git コミット＋タグ → git bundle（バックアップ）を作る。
# 使い方: sh scripts/save-checkpoint.sh "メッセージ" [タグ名] [bundleの出力先ディレクトリ]
set -e
cd "$(dirname "$0")/.."
MSG="${1:?メッセージを指定してください}"; TAG="$2"; OUT="${3:-..}"
node --experimental-strip-types --test tests/*.test.ts 2>&1 | grep -E "^# (tests|pass|fail)"
git add -A
git commit -q -m "$MSG" || echo "(変更なし)"
[ -n "$TAG" ] && git tag -f -a "$TAG" -m "$MSG"
git bundle create "$OUT/cross-gear-latest.bundle" --all
git log --oneline | head -3
echo "保存しました。再開: docs/PROGRESS.md を読む → git bundle からは 'git clone cross-gear-latest.bundle cross-gear'"
