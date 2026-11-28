#!/bin/sh
# 外部環境（Node.js 22以上＋ネットワーク環境）で順番に検証を実行するスクリプト。
# すべて成功した場合のみ v6-complete タグを作成する前提で使う。
set -e
cd "$(dirname "$0")/.."

NODE_MAJOR=$(node -p "process.versions.node.split('.')[0]")
if [ "$NODE_MAJOR" -lt 22 ]; then
  echo "ERROR: Node.js 22以上が必要です（現在: $(node -v)）"
  exit 1
fi

echo "1/5 npm install"
npm install

echo "2/5 npm test"
npm test

echo "3/5 npm run typecheck"
npm run typecheck

echo "4/5 npm run build (Vite)"
npm run build

echo "5/5 sh build-standalone.sh (esbuild 単一HTML互換確認)"
if command -v esbuild >/dev/null 2>&1 || [ -n "$ESBUILD" ]; then
  sh build-standalone.sh
else
  ESBUILD="./node_modules/.bin/esbuild" sh build-standalone.sh
fi

echo ""
echo "基本検証はすべて通過しました。続けて UI 回帰テストを実行してください:"
echo "  ESBUILD=./node_modules/.bin/esbuild NODE_PATH=./node_modules sh tests/ui/run-all.sh"
echo "全コマンド通過後のみ実行:"
echo "  sh scripts/save-checkpoint.sh \"Vite build・品質設定・CPU Worker・UI仕上げ検証済み\" v6-complete"
