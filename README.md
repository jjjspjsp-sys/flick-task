# flick-task

フリック（スワイプ）でステータス管理する、モバイルファーストのタスク管理Webアプリ。

- 開いた瞬間に入力欄へフォーカス。そのまま打ち込んで Enter で追加
- 右スワイプ = 完了 / 左スワイプ = アーカイブ（ボタン操作も併用可）
- ステータスは 未着手 / 進行中 / 完了
- Liquid Glass UI（白ベース、`backdrop-filter` のガラス質感、大きな角丸、繊細な影）
- 初回ロード時は全画面スケルトンローディング
- タスク文から AI が優先度・カテゴリを推定（本番: Workers AI / デモ: ヒューリスティクス）

デザインは Apple Human Interface Guidelines（https://developer.apple.com/design/human-interface-guidelines/）の素材・奥行き・モーションの考え方と、Material Design 3（https://m3.material.io/）の状態表現を参照しています。

## 技術選定と理由

| 領域 | 選定 | 理由 |
| --- | --- | --- |
| フロント | React 19 + Vite + TypeScript | コンポーネント設計と型安全性。Vite の高速な開発サーバ/ビルド |
| スタイル | Tailwind CSS v4 + カスタムCSS | ユーティリティで素早く組み、Liquid Glass のような表現（backdrop-filter、グラデーション、シマー）はカスタムCSSで担うため併用 |
| アニメーション/ジェスチャ | Motion（framer-motion 後継） | スワイプ判定（drag + 速度/距離）とスプリング物理アニメーション、リストのレイアウトアニメーションを宣言的に書ける |
| バックエンド | Hono（Cloudflare Workers） | Workers の標準的フレームワーク。軽量で型安全、エッジで動く |
| DB | Cloudflare D1 | Workers と同一基盤で完結する SQLite。無料枠で十分 |
| AI | Cloudflare Workers AI | APIキー不要で Cloudflare 内で完結。タスク文→優先度/カテゴリ推定に使用 |
| 認証 | Google 認証のみ（Google Identity Services + IDトークン検証） | 自前パスワードを持たず、漏洩リスクと実装・運用コストを避ける |
| テスト | Vitest（ユニット）+ Playwright（E2E） | ロジックは高速なユニットテスト、主要フロー（起動→スケルトン→追加→スワイプ完了→アーカイブ）は実ブラウザで検証 |

## 動作モード

環境変数が未設定の項目は自動でデモ動作にフォールバックします。**認証情報のモックや捏造はしていません**（Google クライアントIDが無ければ認証自体をバイパスし、画面に「デモモード」と明示します）。

| 設定 | 本番 | 未設定時（デモ） |
| --- | --- | --- |
| `VITE_GOOGLE_CLIENT_ID` | Google サインインボタンを表示 | デモモード（認証バイパス） |
| `VITE_API_URL` | Workers API と通信 | ローカルモード（localStorage 保存、推定はヒューリスティクス） |

## ローカル起動

```bash
npm install
npm run dev        # http://127.0.0.1:5173
```

ビルドとプレビュー:

```bash
npm run build
npm run preview    # http://127.0.0.1:4173
```

テスト:

```bash
npm test           # Vitest ユニットテスト
npm run test:e2e   # Playwright E2E（初回は npx playwright install が必要）
```

## バックエンド（Workers）のローカル起動

```bash
npm run db:local   # ローカル D1 にスキーマ適用
npm run worker:dev # wrangler dev
```

フロントから使う場合は `.env.local` に `VITE_API_URL=http://127.0.0.1:8787` を設定します。
ローカルでは `worker/wrangler.toml` の `ALLOW_DEMO = "1"` により、Google トークンなしでデモユーザーとして動作します。

## デプロイ手順（Cloudflare / Google OAuth）

デプロイには各アカウントでの操作が必要です。

### 1. Google OAuth クライアントの発行

1. [Google Cloud Console](https://console.cloud.google.com/apis/credentials) でプロジェクトを作成
2. 「OAuth クライアント ID」を「ウェブ アプリケーション」で作成
3. 承認済みの JavaScript 生成元に、デプロイ先ドメイン（例: `https://flick-task.pages.dev`）と `http://localhost:5173` を追加
4. 発行されたクライアント ID を控える

### 2. D1 データベース作成

```bash
npx wrangler d1 create flick-task-db
```

表示された `database_id` を `worker/wrangler.toml` の `REPLACE_WITH_YOUR_D1_DATABASE_ID` と差し替え、スキーマを適用:

```bash
npx wrangler d1 execute flick-task-db --remote --config worker/wrangler.toml --file worker/schema.sql
```

### 3. Workers API のデプロイ

`worker/wrangler.toml` の `[vars]` を設定:

- `GOOGLE_CLIENT_ID` = 手順1のクライアントID
- `ALLOW_DEMO` = `"0"`（本番）

```bash
npm run worker:deploy
```

デプロイ後に表示される URL（例: `https://flick-task-api.<account>.workers.dev`）を控えます。

### 4. フロントエンドのデプロイ（Cloudflare Pages）

環境変数を設定してビルドし、Pages へデプロイ:

```bash
VITE_GOOGLE_CLIENT_ID=<手順1のID> VITE_API_URL=<手順3のURL> npm run build
npx wrangler pages deploy dist --project-name flick-task
```

または Pages の Git 連携でこのリポジトリを接続し、ビルドコマンド `npm run build`、出力 `dist`、環境変数に上記2つを設定してください。

## ディレクトリ構成

```
src/            フロントエンド（React）
  components/   TaskInput / TaskItem / Skeleton
  lib/          store（タスク状態ロジック）/ estimate（AI推定のフォールバック）/ swipe（判定）
  api.ts        API クライアント（ローカル/リモート切替）
worker/         Cloudflare Workers API（Hono + D1 + Workers AI）
  src/index.ts
  schema.sql
  wrangler.toml
tests/
  unit/         Vitest
  e2e/          Playwright
```
