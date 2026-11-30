# ネイルチップ制作費 計算ツール

React (Vite) + Cloudflare Pages Functions + Cloudflare D1 で構築された、月次ネイルチップ制作費の計算・保存ツールです。

## 主な機能
- **4桁パスコード認証**：環境変数 `APP_PASSCODE` による簡易ロック
- **マスタ事前登録不要＆順次自動登録**：納品追加モーダルで商品名・単価・数量をそのまま入力でき、初めて入力した商品は自動で商品マスタへ登録。2回目以降は候補から選ぶだけで単価が自動入力されます
- **商品マスタ管理**：`商品名 ┃ 単価` の閲覧・事前登録・編集・削除（マスタ単価を変更しても過去月の金額は変更されません）
- **モーダルフォームでの納品登録**：納品日ごとに複数商品・数量を一括追加
- **月次自動集計テーブル**：`商品 ┃ 数量 ┃ 単価 ┃ 金額` と合計金額を自動計算（消費税表記なし）
- **月次確定 & 過去月閲覧**：`〇年〇月分` としてD1へ確定保存し、いつでも過去月を参照可能
- **テキストコピー機能**：集計結果をそのままLINEやメモに貼り付け可能

---

## デプロイ手順（GitHub + Cloudflare Pages + D1）

### 1. GitHub リポジトリへアップロード
ZIPを解凍し、GitHubに新規リポジトリを作成してプッシュします。

```bash
cd nail-chip-calc
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin [https://github.com/](https://github.com/)<あなたのユーザー名>/<リポジトリ名>.git
git push -u origin main
```

### 2. Cloudflare D1 データベースの作成と初期化
Cloudflare ダッシュボードまたは Wrangler CLI で D1 データベースを作成します。

```bash
# 依存パッケージをインストール
npm install

# Cloudflare にログイン
npx wrangler login

# D1 データベースを作成
npx wrangler d1 create nail-chip-calc-db
```

出力された `database_id` を `wrangler.toml` の `YOUR_D1_DATABASE_ID` に貼り付けます。
その後、本番用テーブルを作成します。

```bash
npm run db:init:remote
```

※ Cloudflare ダッシュボード（Workers & Pages → D1 → 対象DB → Console）に `schema.sql` の中身を貼り付けて実行してもOKです。

### 3. Cloudflare Pages の作成と設定
1. Cloudflare ダッシュボード → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**
2. 作成した GitHub リポジトリを選択
3. ビルド設定を入力：
   - **Framework preset**: `None`（または `Vite`）
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
4. 初回デプロイ後、Pages プロジェクトの **Settings** から以下を設定：
   - **Bindings（Functions → D1 database bindings）**
     - Variable name: `DB`
     - D1 database: `nail-chip-calc-db`
   - **Environment variables（Variables and Secrets）**
     - Variable name: `APP_PASSCODE`
     - Value: 任意の4桁の数字（例：`1234`） ※Production / Preview 両方に設定推奨
5. 設定を反映するため **Deployments** から最新デプロイを **Retry deployment**（再デプロイ）すれば完了です。

---

## ローカル動作確認（任意）

```bash
npm install
cp .dev.vars.example .dev.vars
# .dev.vars の APP_PASSCODE を好みの4桁に変更

# ローカルD1テーブル初期化
npm run db:init:local

# ビルドしてローカルの Pages Functions 環境を起動
npm run build
npm run cf:dev
```
