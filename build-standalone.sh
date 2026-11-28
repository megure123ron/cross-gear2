#!/bin/sh
# 単一ファイル play.html を作る（ブラウザで開くだけで遊べる）。Vite を使わない簡易ビルド。
set -e
ESBUILD="${ESBUILD:-esbuild}"
mkdir -p dist
$ESBUILD src/main.tsx --bundle --minify --format=iife --target=es2020 --jsx=automatic \
  --define:process.env.NODE_ENV='"production"' --loader:.jpg=dataurl --outfile=dist/app.js
python3 - <<'PY'
js = open('dist/app.js', encoding='utf-8').read().replace('</script', '<\\/script')
css = open('dist/app.css', encoding='utf-8').read()
html = f'''<!doctype html><html lang="ja"><head><meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"/>
<meta name="theme-color" content="#07080b"/><title>クロス棋ア（CROSS GEAR）</title>
<style>{css}</style></head><body><div id="root"></div><script>{js}</script></body></html>'''
open('dist/play.html', 'w', encoding='utf-8').write(html)
PY
