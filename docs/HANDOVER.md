# 引き継ぎ資料（クロス棋ア／CROSS GEAR）

作成: 2026-11-22 ／ 最新タグ: `v6-gacha` ／ 想定読者: この開発を引き継ぐ別のAI・開発者
**最初に `docs/PROGRESS.md` と、このファイルを読んでください。**

## 1. これは何か
将棋に特殊能力（17種）を足したスマホ向けWebゲーム。React 19 + TypeScript + Vite（今は esbuild で単一HTMLも出せる）。CPU戦（3段階）、同じ端末での対人、オンライン部屋（中継サーバー）、スキン100種のガチャ、コインとミッション、能力の演出。ユーザーは日本語話者で、スマホで確認します。回答は簡潔に、結論から。

## 2. 現在の状態（2026-11-22）
- **コードは全てコミット済み**（作業途中で壊れているファイルはありません）。テストは全て合格: `npm test` 69件、画面テスト7本（compat／economy／flows／home／online／fx／gacha）。
- 完了: 将棋エンジンと17能力、CPU、オンライン中継、駒・盤の2.5D表示、スキン100種（素材・模様・枠・飾り）、経済（ログイン・ミッション・初回達成・pt交換・ソフト上限）、能力の演出（Canvas2D・3段階）、ガチャ演出（レア度別）、スキン詳細の組み合わせプレビュー、画面遷移。

## 3. 作業途中・未着手（優先順）
1. **Vite build 化（承認済み・未着手）**: コード分割で正式配布。`play.html` は演出（`src/ui/fx/`）やガチャを遅延読み込みにした「ライト版」にする。既存の起動方法・URL・対局機能との互換を確認してから切り替える。現状は `build-standalone.sh`（esbuild 単一ファイル）で、Vite は `package.json`・`vite.config.ts`・`index.html` を用意しただけで**一度も実行して確認していない**。
2. **品質設定**: 低・中・高の手動切替UI（今は `autoQuality()` で自動、`FxEngine` は重いと粒子数を自動で減らす）。素材圧縮、`prefers-reduced-motion` は演出CSSのみ対応済み。
3. **CPU思考の Web Worker 化**: 上級で主スレッドが約0.9秒止まる。`src/engine/ai/cpu.ts` の `chooseCpuStep` を Worker に載せ、`Game.tsx` の CPU 用 `useEffect` から呼ぶ。
4. **駒の選択・移動アニメ、成駒の見分け（金縁など）**: 工程1の残り。`Board.tsx`・`styles.css`。
5. **実機確認**: iPhone 13／iOS 18、Android、PC Chrome。FPS・発熱・メモリは未測定（ヘッドレスChromeのみ）。
6. **効果音**: 未実装（音声素材もなし）。
7. **PixiJS への差し替え（任意）**: 開発環境に導入できなかったため Canvas2D で実装。`FxEngine` の公開メソッド（`burst`/`ring`/`beam`/`bolt`/`rune`/`glow`/`flash`/`shake`/`stream`/`custom`）を保てば `skills.ts`・`gacha.ts` はそのまま使える。
8. **オンライン対戦の公開**: `server/relay.mjs` を wss で公開する場所が必要。再接続・切断時の勝敗扱いは未実装。
9. 素材（Blender・Rive・画像生成）は**ユーザー担当**。必要になったら、サイズ・形式・透過・用途・デザイン指示を具体的に伝えること。

## 4. 守る条件（ユーザー指示）
- 変更禁止: 将棋のルール、駒の動き、17能力の効果と発動条件（`src/engine/**`）、オンライン対局（`server/relay.mjs`・`src/ui/net.ts`）。
- ガチャ確率（N55/R28/SR13/SSR4）・価格（1回100／10連900・10連最後はSR以上確定）・重複返却（N20/R50/SR120/SSR300）は、承認済みの改定以外を変えない。`tests/compat.test.ts` が固定している。
- 経済は承認済み（ログイン30/30/40/40/50/50/150、デイリー3つ、ウィークリー4つ、初回達成、コレクション達成、300ptでSSR交換、CPU戦は1日15局超で半分）。数値の変更は事前にユーザーへ案を出す。
- 既存スキンは見た目の変更・追加OK（ID・レア度は維持。`compat.test.ts` が見張る）。既存の保存データは気にしなくてよい（ユーザーの試し遊びのみ）。
- 描画とロジックを分離する。演出は「演出→盤の更新（commit）」の順（オンライン同期のため）。
- 仕様変更・データ破壊の恐れがあるときだけ確認し、それ以外は自律的に進めてよい。作業の区切りで `docs/PROGRESS.md` を更新し `sh scripts/save-checkpoint.sh` で保存する。

## 5. 動かし方・検証
- `npm install` → `npm run dev` / `npm run build`（Vite。未検証）。インストールなしで確認するなら `build-standalone.sh`（esbuild 要）で `dist/play.html`。
- テスト: `npm test`（Node 22 以上、依存なし）。画面テスト: `ESBUILD=… NODE_PATH=… sh tests/ui/run-all.sh`（Playwright・esbuild・`ws` が必要。オンラインは `PORT=8787 node server/relay.mjs` を別に起動）。見た目の確認は `tests/ui/sheet.tsx`（全スキンの一覧）。
- 戻し方: `git checkout <タグ>`。タグ: `v5-baseline`（配布済みv5）→ `v5-phase0` → `v6-visual-economy` → `v6-fx-wip` → `v6-fx` → `v6-gacha`。

## 6. 設計メモ（つまずきやすい所）
- 座標は `r=0` が後手側の一段目、`c=0` が9筋。先手は r が減る方向へ進む。後手が下のとき盤は180度回して表示（`Board.tsx` の写像、演出は `FxCanvas.tsx` で実際のマス要素の位置を使う）。
- 駒には `id` を付与（`assignPieceIds`）。封印や強化は駒IDに紐づく。オンラインは両端末が同じ `seed` で同じエンジンを動かし、手（`CpuStep` 形式）だけを中継する。
- 複数回移動（ダブルジャンプ・ロイヤルラッシュ・ロイヤルコマンド）は `TurnState.sequence` で管理。途中終了は `stopSequence`。
- 詰み判定は「詰みを受ける側のターン開始時（ゲージ回復後）に、使える能力も含めて逃れられるか」（`canEscapeByAbility`）。打ち歩詰めも同様。
- スキンは `skins.ts` の表（`ROWS` が既存50種、`NEW_ROWS` が新規50種）→ `skinVars()` が CSS 変数を作る。模様は `patterns.ts` が SVG を組み立てる。
- 経済は `economy.ts` の純粋関数。画面側は `App.tsx` の `apply()` が最新の保存データに対して計算する（古い状態で上書きしないため）。日付は端末の時計で、巻き戻しは無視し受取は1日1回。

## 7. 既知の問題・注意
- `src/ai/`（`cpu.ts`・`step.ts`）はどこからも使われていない古い重複コード（削除候補）。
- 過去の作業で作業フォルダに残っていた旧試作（旧 `skins.ts`・`gacha.ts`・`save.ts`・`meta.ts`・`Panels.tsx`・`logo.jpg`・`gacha.test.ts`）は、v5実装時に置き換え・削除済み（配布物ではない）。
- GitHub のリモートは未設定（ローカルのgitのみ）。ネットワークのない環境で作業したため、`npm install` や Vite の実行は確認していない。
- スキン100種は見た目の個別の作り込みに差がある（素材・模様・枠で差別化済みだが、実機での見映えの最終調整は未実施）。
- 実機の性能は未測定。ヘッドレスChrome（ソフトウェア描画）で融合演出が平均16.7ms/フレーム。

## 8. ファイル一覧（`git ls-files` から自動生成）
| ファイル | 行数 | 役割 |
|---|---|---|
| `README.md` | 40 |  |
| `build-standalone.sh` | 16 | 単一ファイル play.html を作る（esbuild） |
| `docs/BASELINE.md` | 9 | 工程0の基準 |
| `docs/PROGRESS.md` | 63 | 進捗・再開手順 |
| `index.html` | 14 |  |
| `package.json` | 27 |  |
| `public/icon.svg` | 1 |  |
| `public/manifest.webmanifest` | 3 |  |
| `scripts/save-checkpoint.sh` | 13 | テスト→コミット→bundle |
| `server/relay.mjs` | 70 | オンライン部屋の中継サーバー（ws） |
| `src/ai/cpu.ts` | 177 | 【未使用・古い重複コード】削除候補 |
| `src/ai/step.ts` | 17 | 【未使用・古い重複コード】削除候補 |
| `src/assets.d.ts` | 1 |  |
| `src/engine/ai/cpu.ts` | 232 | CPU 初級・中級・上級 |
| `src/engine/ai/index.ts` | 1 |  |
| `src/engine/game/abilities.ts` | 93 | 17能力の定義（コスト・使用者・1ターン1回の枠） |
| `src/engine/game/activations.ts` | 379 | 各能力の効果（performAbility / abilityInputs） |
| `src/engine/game/index.ts` | 6 |  |
| `src/engine/game/modifiers.ts` | 73 | 壁・足跡・強化を移動生成に伝えるフック |
| `src/engine/game/queries.ts` | 27 | 局面の参照ヘルパー |
| `src/engine/game/turn.ts` | 265 | ターン進行・千日手・詰み判定（能力込み） |
| `src/engine/game/types.ts` | 67 | ゲーム状態（ゲージ・ターン・効果・複数回移動の進行） |
| `src/engine/shogi/index.ts` | 4 |  |
| `src/engine/shogi/pieces.ts` | 86 | 駒の動きのデータ（成り駒・馬龍・影銀） |
| `src/engine/shogi/rules.ts` | 243 | 合法手・王手・詰み・二歩・打ち歩詰め（UI非依存） |
| `src/engine/shogi/sfen.ts` | 74 | SFEN読み書き、駒ID付与 |
| `src/engine/shogi/types.ts` | 71 | 将棋の型（駒・盤・手・移動フック）。馬龍=U、影銀=Z |
| `src/main.tsx` | 5 |  |
| `src/ui/App.tsx` | 103 | 画面切替・ログイン・通知・経済の配線 |
| `src/ui/Board.tsx` | 91 | 盤・駒（2.5D）・持ち駒・ゲージ |
| `src/ui/Fx.tsx` | 48 | 従来のCSS演出（フォールバック）とFxEvent型 |
| `src/ui/Game.tsx` | 312 | 対局画面（CPU/同端末/オンライン、能力操作、演出呼び出し） |
| `src/ui/Home.tsx` | 153 | ホーム・個人/対人の設定・オンライン部屋 |
| `src/ui/Missions.tsx` | 63 | ミッション画面・ログイン受取カード |
| `src/ui/Rules.tsx` | 150 | ルール・駒と動き（図）・能力一覧・演出プレビュー |
| `src/ui/Shop.tsx` | 169 | ガチャ・コレクション・スキン詳細・pt交換 |
| `src/ui/economy.ts` | 181 | ログイン・ミッション・初回達成・pt・ソフト上限（純粋関数） |
| `src/ui/fx/FxCanvas.tsx` | 82 | FxPlayer（豪華/簡易/OFF）と演出モード |
| `src/ui/fx/context.ts` | 48 | 演出に必要なマス情報の抽出（純粋関数） |
| `src/ui/fx/engine.ts` | 179 | Canvas2D演出エンジン（粒子・リング・ビーム・揺れ） |
| `src/ui/fx/skills.ts` | 199 | 17能力の専用演出スクリプト |
| `src/ui/labels.ts` | 53 | 表示名・能力の説明 |
| `src/ui/net.ts` | 43 | オンライン部屋のWebSocketクライアント |
| `src/ui/patterns.ts` | 56 | SVG模様ライブラリ・盤の飾り |
| `src/ui/profile.ts` | 23 | 保存データ（localStorage cg.profile） |
| `src/ui/rewards.ts` | 10 | 対局報酬の基本表 |
| `src/ui/skins.ts` | 294 | スキン100種・素材/模様/枠/飾り・skinVars・ガチャ抽選 |
| `src/ui/styles.css` | 330 | 全スタイル（盤・駒・演出・各画面） |
| `tests/abilities.test.ts` | 407 | 単体テスト |
| `tests/compat.test.ts` | 144 | 互換性ガード（スキンID・価格・報酬・能力コスト） |
| `tests/cpu.test.ts` | 55 | 単体テスト |
| `tests/economy.test.ts` | 92 | 経済の単体テスト |
| `tests/fxinfo.test.ts` | 42 | 演出情報の単体テスト |
| `tests/game.test.ts` | 120 | 単体テスト |
| `tests/shogi.test.ts` | 72 | 単体テスト |
| `tests/skins.test.ts` | 63 | 単体テスト |
| `tests/ui/harness.tsx` | 12 | 任意の局面で画面を起動する検証用 |
| `tests/ui/run-all.sh` | 20 | 画面テストの一括実行 |
| `tests/ui/sheet.tsx` | 11 | 全スキンの見本一覧 |
| `tests/ui/ui-compat.py` | 32 | 画面テスト（Playwright） |
| `tests/ui/ui-economy.py` | 41 | 画面テスト（Playwright） |
| `tests/ui/ui-flows.py` | 32 | 画面テスト（Playwright） |
| `tests/ui/ui-fx.py` | 43 | 画面テスト（Playwright） |
| `tests/ui/ui-home.py` | 37 | 画面テスト（Playwright） |
| `tests/ui/ui-online.py` | 40 | 画面テスト（Playwright） |
| `tests/ui/ui-smoke.py` | 17 | 画面テスト（Playwright） |
| `tsconfig.json` | 25 |  |
| `vite.config.ts` | 4 |  |
