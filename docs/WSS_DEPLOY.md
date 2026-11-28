# オンライン中継サーバー（`server/relay.mjs`）WSS 公開ガイド

**注意: 実際の外部公開・デプロイはユーザーの明示的な許可を得てから実施してください。**

## 1. 環境変数と既定値

| 変数名 | 既定値 | 説明 |
|---|---|---|
| `PORT` | `8787` | 待ち受けポート（ホスティング環境の指定ポートに合わせる） |
| `GRACE_MS` | `30000` | 予期しない切断時の再接続猶予時間（ミリ秒） |
| `MAX_STEPS` | `2000` | 1部屋あたりに保持する手番履歴の最大件数 |

## 2. サーバー要件・起動手順
- Node.js 18 以上（検証済み環境は Node 22 以上を推奨）＋ `ws` パッケージ（`npm install`）
- 起動コマンド:
  ```sh
  PORT=8787 node server/relay.mjs
  ```
- ヘルスチェック・疎通: 起動時に `CROSS GEAR relay listening on :<PORT>` が出力され、30秒ごとに WebSocket `ping/pong` による死活監視を行う。

## 3. WSS（TLS 終端）構成例
ブラウザの `https://` ページから接続する場合、混合コンテンツ制限により `ws://` はブロックされるため、`wss://` が必須。

### パターンA: PaaS（Fly.io / Render / Railway 等）
- プラットフォーム側が TLS 終端を行い、`PORT` 環境変数でアプリへ転送するため、`node server/relay.mjs` をそのまま起動するだけで `wss://<domain>` として公開可能。
- スリープ機能があるプランでは対局中に切断されやすいため、常時稼働または WebSocket アイドルタイムアウトが 60 秒以上の設定を推奨。

### パターンB: リバースプロキシ（Nginx 例）
```nginx
location / {
    proxy_pass http://127.0.0.1:8787;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host $host;
    proxy_read_timeout 120s;
}
```
- `proxy_read_timeout` は `relay.mjs` の 30 秒 ping 間隔より長く（例: 120 秒）設定する。

## 4. クライアント側の接続先
- `src/ui/Home.tsx` の `defaultServer()` は、アプリを `https://` で配信した場合は自動的に `wss://<location.host>` を既定値にする。
- 静的サイト（GitHub Pages 等）と中継サーバーを別ドメインで運用する場合は、「対人プレー」→「サーバーの設定」に `wss://<relay-domain>` を入力して接続する。

## 5. セキュリティ・運用上の確認事項
- **実装済み**: `maxPayload: 16 * 1024`（16KB 上限）、JSON パース失敗時の無視、4桁部屋番号の衝突回避、再接続時の 16進トークン照合、旧ソケット無効化。
- **公開前・運用時の検討事項**:
  - `Origin` ヘッダ検証の追加（第三者サイトからの無断相乗り防止）。
  - 接続数・`create` レート制限および最大部屋数上限の追加（DoS 対策）。
  - 公開 URL とエラーログの監視（個人情報はサーバーに保存されない）。
