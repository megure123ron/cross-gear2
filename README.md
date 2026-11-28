> 再開・引き継ぎは **`docs/PROGRESS.md`** を最初に読んでください（進捗・未完了・再開手順）。

# クロス棋ア（CROSS GEAR）ゲームエンジン

React 画面を載せる前の、UI非依存のルールエンジン（TypeScript）です。

## 構成
- `src/engine/shogi/` 通常将棋（盤・合法手・成り・持ち駒・二歩・打ち歩詰め・王手/詰み）。能力は一切知らない
- `src/engine/game/` ゲージ・ターン進行・効果の期限・能力・千日手・詰み判定（能力込み）
  - `abilities.ts` 能力の一覧（コスト・使用者・1ターン1回の枠）
  - `activations.ts` 各能力の効果（`performAbility` / `abilityInputs` / `listAvailableAbilities`）
  - `modifiers.ts` 壁・足跡・強化を通常将棋の移動生成に伝えるフック
  - `turn.ts` ターン進行（`createGame` / `playMove` / `stopSequence` / `endTurn`）
- `tests/` `npm test`（Node 22 以上。外部ライブラリなし）

## UI から使う流れ
1. `createGame({ seed })` で開始（`seed` はホース・トレイルの乱数）
2. 能力ボタン: `listAvailableAbilities(core)` → 使用者 `userPieceIds` を選ぶ → `abilityInputs(core, id, userId)` で対象の候補を取得 → `performAbility(core, id, userId, input)`
3. 移動: `turnLegalMoves(core)` → `playMove(core, move)`。複数回移動の途中で終えるときは `stopSequence(core)`
4. `core.result` が `null` でなければ対局終了（詰み・千日手）

## 画面（React + Vite）
- `src/ui/` スマホ縦画面。ホーム（個人プレー／対人プレー／ルールと駒・能力／スキン・ガチャ）、対局画面、演出（スキップ・ON/OFF）
- `src/engine/ai/` CPU（初級・中級・上級。先手・後手・ランダムを選べる）
- `src/ui/skins.ts` 盤と駒のデザイン50種（従来・かっこいい・未来・カワイイ・自然・特別）。コインでガチャ（1回100／10連900、10連の最後はSR以上確定、重複はコインに戻る）
- コイン: CPU戦（強さと勝敗で10〜100）、オンライン対戦（勝40／分20／負15）。同じ端末での対人は増えません
- 開発: `npm install` → `npm run dev` / `npm run build`
- インストール不要で遊ぶ: `dist/play.html` をブラウザで開く（`./build-standalone.sh` で再生成。esbuild が必要）

## オンライン対戦（部屋）
- `server/relay.mjs` は「部屋を作る・入る・手を相手に中継する」だけのサーバーです（判定は両端末のエンジンが同じ乱数の種で行う）
- 起動: `npm install` → `npm run server`（既定 ポート8787）。画面の「サーバーの設定」にアドレス（例 `ws://192.168.0.10:8787`）を入れます
- インターネットで遊ぶには、このサーバーを `wss://` で公開できる場所に置く必要があります（このリポジトリでは公開まではしていません）

## 動作確認
- `npm test`（エンジン・CPU・スキン・コインのテスト）
- `tests/ui/*.py`（Playwright）: `harness.tsx` で任意の局面から画面を操作して確認。`ui-online.py` は中継サーバーを起動して2画面で対戦を確認

## 未対応
- Service Worker（オフライン起動）、効果音、CPU の Web Worker 化（今は考え中に画面が少し止まります）、オンライン対戦の再接続・切断時の勝敗扱い
