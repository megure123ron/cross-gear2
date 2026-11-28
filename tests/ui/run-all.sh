#!/bin/sh
# 画面の回帰テストを一括で実行する（Playwright と esbuild と ws が使える環境用）。
# 使い方: ESBUILD=/path/to/esbuild NODE_PATH=/path/to/node_modules sh tests/ui/run-all.sh
set -e
cd "$(dirname "$0")/../.."
ESBUILD="${ESBUILD:-esbuild}"
./build-standalone.sh >/dev/null
$ESBUILD tests/ui/harness.tsx --bundle --format=iife --target=es2020 --jsx=automatic --loader:.jpg=dataurl \
  --define:process.env.NODE_ENV='"production"' --outfile=/tmp/h/harness.js >/dev/null
python3 - <<'PY'
js=open('/tmp/h/harness.js',encoding='utf-8').read().replace('</script','<\\/script'); css=open('/tmp/h/harness.css',encoding='utf-8').read()
open('/tmp/h/harness.html','w',encoding='utf-8').write(f'<!doctype html><html><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/><style>{css}</style></head><body><div id="root"></div><script>{js}</script></body></html>')
PY
echo "== compat";  python3 tests/ui/ui-compat.py
echo "== flows";   python3 tests/ui/ui-flows.py | tail -3
echo "== economy"; python3 tests/ui/ui-economy.py
echo "== fx"; python3 tests/ui/ui-fx.py
echo "== gacha"; python3 tests/ui/ui-gacha.py
echo "== home";    python3 tests/ui/ui-home.py | tail -3
echo "== online (要: 別端末で server/relay.mjs を PORT=8787 で起動)"; python3 tests/ui/ui-online.py | tail -4
