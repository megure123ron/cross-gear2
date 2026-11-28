# 工程0 ベースライン（ビジュアル強化の開始時点）

- Git: `v5-baseline`（配布済み v5 と完全に同一）／ `v5-phase0`（互換性ガードと回帰スクリプトを追加）
- バックアップ: `cross-gear-v5.zip`（配布済み）、`cross-gear-v5-baseline.bundle`（git bundle）
- テスト: `npm test` 57件（エンジン・CPU・スキン・コイン・互換性ガード）、UI回帰 `tests/ui/run-all.sh`（compat／flows／home／online）すべて合格
- 実測（ヘッドレスChrome・ソフトウェア描画・ローカルファイル）: DCL 112ms／load 479ms、JS 356KB（画像込み・gzip 約156KB）、CSS 22KB、対局画面のDOM 240ノード、演出 約61fps、CPU上級の思考で約0.9秒の主スレッド占有
- 既存スキン: 50種（N20／R15／SR10／SSR5）、ガチャ N55／R28／SR13／SSR4、1回100・10連900（最後はSR以上確定）、重複返却 N20／R50／SR120／SSR300
- 触らない境界: `src/engine/**`、`server/relay.mjs`、`src/ui/net.ts`、保存データ形式（`cg.profile`）、既存スキンID
- 戻し方: `git checkout v5-baseline`（または `git reset --hard v5-baseline`）
