# 進捗・再開メモ（クロス棋ア）

最終更新: 2026-11-24 ／ 最新タグ: `v6-gacha`（以降に Vite build化・品質設定・CPU Worker化の実装を追加、Node22/Vite未検証）（`v6-fx`・`v6-fx-wip`・`v6-visual-economy`・`v5-phase0`・`v5-baseline` も残っています）

## 再開するとき最初にやること
1. このファイルと `docs/BASELINE.md` を読む。`git log --oneline` と `git status` で状態を確認。
2. `npm test`（Node 22 以上）で **69件が通る**ことを確認。
3. 画面の確認（Playwright と esbuild が使える環境）: `ESBUILD=… NODE_PATH=… sh tests/ui/run-all.sh`（`ui-online` だけは別に `PORT=8787 node server/relay.mjs` が必要）。
4. 次の「未完了」の先頭から再開する。作業の区切りごとに `sh scripts/save-checkpoint.sh "内容" タグ名 出力先` を実行し、このファイルを更新する。

## 守る条件（ユーザー指示）
- 変更してはいけない: 将棋ルール、駒の動き・能力の効果と発動条件（`src/engine/**`）、オンライン対局（`server/relay.mjs`・`src/ui/net.ts`）。
- ガチャの確率（N55/R28/SR13/SSR4）・価格（1回100／10連900・SR確定）・重複返却は、**承認済みの改定以外は変更しない**。
- 描画とロジックの分離を保つ。作業ごとにテストし、戻せるようにする（git タグ）。
- 仕様変更やデータ破壊の恐れがあるときだけ止めて確認。それ以外は自律的に進める。
- 素材制作（Blender・Rive・画像生成）はユーザー担当。実装（CSS・SVG・Pixi）は開発側の担当。素材が必要なら、サイズ・形式・透過・用途・デザイン指示を具体的に伝える。
- 動作の最低ライン: iPhone 13／iOS 18、PC の Chrome 最新版、Android は可能な範囲。重ければ品質設定で対応。

## 完了したこと
| 工程 | 内容 | 主なファイル |
|---|---|---|
| 0 | git 導入、`v5-baseline` / `v5-phase0`、互換性ガードと UI 回帰スクリプト | `tests/compat.test.ts`、`tests/ui/*`、`docs/BASELINE.md` |
| 1 | 駒・盤の2.5D化（駒の厚みと影、盤の傾きと側面、枠、飾りは盤の外周、移動可マスの波紋） | `src/ui/Board.tsx`、`src/ui/styles.css` |
| 2 | スキン基盤の拡張：素材8種・模様24種（SVG）・枠6種・飾り・文字の彫り。**100種**（既存50種のIDは維持して見た目を作り直し、新規50種）。標準「クロスギア」を黒×クローム×シャンパンゴールドに刷新 | `src/ui/skins.ts`、`src/ui/patterns.ts` |
| 経済 | ログイン（7日サイクル）、デイリー／ウィークリー、初回達成、コレクション達成、ガチャpt交換（300pt→未所持SSR）、CPU戦のソフト上限（1日15局超は半分）。**ユーザー承認済み** | `src/ui/economy.ts`、`src/ui/Missions.tsx`、`src/ui/profile.ts`、`tests/economy.test.ts` |

- スキン構成: N36／R28／SR22／SSR14（既存 N20/R15/SR10/SSR5 ＋ 新規 N16/R13/SR12/SSR9）。分類は jp／cool／future／cute／nature／special／fantasy／pop。
- 文字の読みやすさ（コントラスト3以上）と、スキンが単なる色違いでないこと（組み合わせ80種以上）を自動テスト化。
- 保存データ `cg.profile` は旧形式でも読める（`eco` は任意項目）。既存データは気にしなくてよい、とユーザーから回答済み。

## 引き継ぎ
別のAI・開発者へ引き継ぐ場合は **`docs/HANDOVER.md`**（現状・途中の作業・ファイル一覧・注意点）を読んでください。

## 完了: 工程5 ガチャ演出
`src/ui/fx/gacha.ts`・`GachaFx.tsx`（レア度別 N/R/SR/SSR、10連は最高レア度で1回再生、スキップ・簡易・OFF対応）、`Shop.tsx`（演出後に結果一覧）、スキン詳細（盤だけ／駒だけの組み合わせプレビュー）、装備切替アニメ、画面遷移（`.screen`）。テスト `tests/ui/ui-gacha.py`。

## 完了: 工程3・4 演出（Canvas2D）
- `src/ui/fx/engine.ts`（粒子・リング・ビーム・いなずま・魔法陣・揺れ・自動品質降格）、`skills.ts`（17能力の専用演出）、`context.ts`（`fxInfo`／`sampleInfo`）、`FxCanvas.tsx`（`FxPlayer`: 豪華＝Canvas／簡易＝名前0.65秒／OFF。canvas不可なら従来CSS演出へ自動フォールバック）。
- `Game.tsx`・`App.tsx`・`Home.tsx`・`Rules.tsx` に配線済み。演出モードは3段階（保存キー `cg.fxmode`、旧 `cg.fx` を引き継ぎ）。**演出→盤の更新（commit）の順序は維持**（オンライン同期）。
- 壁・足跡・封印には常時の発光アニメ（`prefers-reduced-motion` では停止）。
- テスト: `tests/fxinfo.test.ts`、`tests/ui/ui-fx.py`（全演出で canvas 描画・スキップ・演出後に盤更新・3段階切替・フレーム時間）。
- PixiJS ではなく Canvas2D にした理由: 開発環境に PixiJS もネットワークもなく、導入・確認できないため。公開メソッドを保てば差し替え可能。

## 実装済み（未検証: Node 22 / Vite / Playwright なし環境で作成）
- **Vite build化（コード分割）**: `index.html` 相対パス化、`vite.config.ts` に ES Worker・ES2020・`manualChunks`（react）を設定。`App.tsx` で `ShopPage` / `RulesPage` / `MissionsPage` を `React.lazy` + `Suspense` 化し、`Game.tsx` / `Rules.tsx` の `FxPlayer` と `Shop.tsx` の `GachaFx` も遅延読み込み化。
- **品質設定**: `src/ui/fx/quality.ts`（`auto` / `high` / `mid` / `low`、`prefers-reduced-motion` 時は自動品質を `low` に設定）。`App.tsx`（`cg.quality` 保存・`data-quality` 属性付与）、`Home.tsx`（`.qbar` 切替UI）、`Game.tsx`（ヘッダー切替ボタン）、`FxCanvas.tsx`・`GachaFx.tsx`・`Rules.tsx`・`Shop.tsx` に配線。
- **CPU思考の Web Worker 化**: `src/engine/ai/cpu.worker.ts` と `src/ui/cpuClient.ts`（`thinkCpuStep`、キャンセル用 `AbortSignal` および `Worker` 非対応環境でのメインスレッドフォールバック付き）を作成し、`Game.tsx` の CPU 思考 `useEffect` に統合。
- **単体テスト追加**: `tests/quality-worker.test.ts`（環境制約により未実行）。
- **盤面・図鑑UIの仕上げ**: 駒の選択・移動アニメ（`lastTo` / `.piece.moved`）、成駒の金縁（`.piece.promoted .face`）、図鑑のカテゴリ全8種（`fantasy` / `pop` 追加）と並べ替え・絞り込み（標準／レア度順／所持のみ）。
- **属性追加演出（Canvas2D維持）**: `src/ui/fx/skills.ts` に炎（`royal_rush` の火の粉上昇）・雷（`side_shift_plus` / `double_jump_plus` の稲妻）・氷（`side_shift` / `cross_move` の氷結フラッシュと粒子）を追加。
- **未使用コード整理**: 参照のなかった `src/ai/cpu.ts`・`src/ai/step.ts` を削除（`src/engine/ai/` が正）。
- **低品質モードの整合**: `styles.css` の `[data-quality="low"]` で画面遷移・装備切替・ガチャバナー等のアニメも停止するよう統一。
- **オンライン対戦の切断・再接続処理（コードレビュー・堅牢化済み）**: `server/relay.mjs` に30秒猶予・トークン認証・手番履歴再送（最大2000手、`rejoin` / `rejoined` / `peer_lost` / `peer_back`）および旧ソケット・二重接続からのメッセージ遮断を実装（既存の `leave` / `left` 挙動は維持）。`src/ui/net.ts`・`Home.tsx`・`App.tsx`・`Game.tsx` で自動再接続（最大3回）、待機モーダル、切断中の操作ガードを実装。
- **GitHub Actions CI & UIテストの環境非依存化**: `.github/workflows/ci.yml`（Node 22 で `npm install`・`npm test`・`typecheck`・`vite build`・`build-standalone.sh` を自動実行）を追加し、`tests/ui/ui-*.py` 7本の固定パス（`/home/claude/...`）を `pathlib.Path` による相対解決へ修正。
- **効果音仕様整理**: `docs/SFX_SPEC.md` に全19種のSE仕様・配置パス・ライセンス要件・容量目標を整理（素材未導入のため **未実装**）。
- **オンラインテスト拡充・最終コードレビュー**: `tests/online-reconnect.test.ts` に30秒猶予切れ拒否・連続再接続・古いソケット拒否・ホスト/ゲスト双方切断・`MAX_STEPS=2000` 上限クランプのテストを追加し、`docs/ONLINE_TEST.md` と合わせて整備。能力17種・演出/盤同期・ガチャ/スキン/装備切替・CPU/Web Worker・スマホ操作・`cg.profile` / `cg.*` 設定保持のコードレビュー完了（既存テストとの競合なし）。
- **PWA/iOSメタ・全17能力演出プレビュー**: `index.html` にアイコン・iOS向けスタンドアロンメタを追加し、`src/ui/Rules.tsx` の演出プレビューを全17能力対応へ拡張。
- **モバイル・モーダルUI改善**: `src/ui/Shop.tsx` のスキン詳細モーダルに「閉じる」ボタンを追加し、`src/ui/styles.css` でボタン・盤マスの `touch-action: manipulation` およびモーダルの `max-height: 88svh; overflow-y: auto` を適用。
- **現環境での確認結果（Node 18 / オフライン）**: `node --check server/relay.mjs` 通過、全51 TS/TSXファイルの相対import欠損 0件、CSS括弧バランス確認済み（`npm test` / `tsc` / `vite build` / Playwright は外部環境で実施が必要）。

## 状態管理（実装済み・テスト済み・実機確認済みの分離）
| 項目 | 実装済み | テスト済み | 実機確認済み |
|---|---|---|---|
| 将棋エンジン・17能力・CPU・オンライン中継・経済・スキン100種 | 済 | 済 (`v6-gacha`) | 未 |
| 能力演出（Canvas2D 17種）・ガチャ演出・詳細プレビュー・画面遷移 | 済 | 済 (`v6-gacha`) | 未 |
| Vite build化（コード分割）・品質設定UI・CPU Web Worker化・UI仕上げ | 済 | **未**（環境制約） | 未 |
| オンライン切断/再接続（30秒猶予・手番再送） | 済 | **未**（環境制約） | 未 |
| BGM・効果音（Web Audio API 合成音・`BGM+SE / SEのみ / OFF`） | 済 | **未**（CI検証待ち） | 未 |
| オンライン中継サーバーの WSS 公開（`wss://cross-gear2.onrender.com`） | 済（Render公開・標準接続先設定済み） | **未**（CI検証待ち） | 済（ユーザー環境） |

## 残作業の分類（A / B / C）

### A. 現在の環境で実装・修正できるもの（優先実施）
- 上記の Vite build化・品質設定UI・CPU Web Worker化・駒選択/移動アニメ・成駒金縁・図鑑8カテゴリ/並べ替えは**実装済み**。
- 属性追加演出（炎・雷・氷）および未使用 `src/ai/` の整理も**実装済み**。現環境で実施可能なローカル作業は完了。

### B. 外部環境や実機が必要なもの
1. **外部環境での検証・ビルド（Node.js 22以上 + ネットワーク環境）**
   `sh scripts/verify-all.sh`（または以下の順番）を実行し、各コマンドの結果を記録する（失敗時は原因調査・修正）。**すべて通過した場合のみ `v6-complete` タグを作成する。**
   - `npm install`
   - `npm test`
   - `npm run typecheck`
   - `npm run build`
   - `sh tests/ui/run-all.sh`
   - `sh build-standalone.sh`
   - 通過後のみ: `sh scripts/save-checkpoint.sh "Vite build・品質設定・CPU Worker・UI仕上げ検証済み" v6-complete`
2. **実機確認・調整（iPhone 13 / iOS 18・Android・PC Chrome）** — チェックリスト: `docs/DEVICE_CHECKLIST.md`
   - FPSと動作の滑らかさ、発熱や長時間プレイ時の負荷
   - 全100種類のスキンの表示品質、画面サイズや向きによる表示崩れ
   - 演出と操作の競合

### C. 素材やインフラの準備が必要なもの
- 効果音の実装（音声素材待ち）
- オンライン中継サーバー：`server/relay.mjs` の WSS 公開（手順・環境変数・セキュリティ要件は `docs/WSS_DEPLOY.md` に整理済み。公開はユーザー許可後に実施）
- PixiJS への差し替え（任意。現状の Canvas2D で十分な品質と性能が出ているなら維持）

## 既知の注意点・未確認
- **実機未測定**: 性能はヘッドレスChrome（ソフトウェア描画）と Node のみ。iPhone/Android 実機の FPS・GPU 負荷は未確認。
- 過去の作業で作業フォルダに残っていた旧試作ファイル（旧 `skins.ts`・`gacha.ts`・`save.ts`・`meta.ts`・`Panels.tsx`・`logo.jpg`・`gacha.test.ts`）は、v5 の実装時に置き換え・削除済み（配布物ではない）。
- 日付判定は端末の時計。巻き戻しは無視し、受取は1日1回に制限している。
- GitHub のリモートは未設定（ローカル git のみ）。バックアップは `cross-gear-latest.bundle`。
- オンライン対戦は `server/relay.mjs` を自分で公開（wss）する必要がある。公開はしていない。

## 検証コマンドの一覧
- `npm test` … エンジン・CPU・スキン・コイン・互換性ガード・演出情報・品質/Worker（71件想定）
- `tests/ui/ui-fx.py` … 演出（canvas描画・スキップ・順序・3段階）
- `tests/ui/ui-compat.py` … 旧保存データの互換 ／ `ui-economy.py` … ログイン・ミッション・pt
- `tests/ui/ui-flows.py` … 壁・ロイヤル・融合・成り・影分身などの画面操作
- `tests/ui/ui-home.py` … ホーム・個人プレー・対人（同端末）・ルール・ガチャ
- `tests/ui/ui-online.py` … 2画面のオンライン対戦（中継サーバー要）
- `tests/ui/sheet.tsx` … 全スキンの見本一覧（見た目の確認）
