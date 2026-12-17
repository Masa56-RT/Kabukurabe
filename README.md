# 株くらべ

株くらべは、日本株の財務・市場データをもとに、企業の特徴を比較するWebアプリです。企業の主要な財務指標をスコア化し、複数の企業を複数の方法で比較できる環境を提供します。
現在はローカル開発環境で動作し、レビューには架空の企業データを使います。

## 主な機能

- 企業のランキング、散布図、レーダーチャートによる比較
- 企業名・証券コードでの検索と、年度別の財務データ表示
- ログイン、ログアウト、パスワード・ユーザー名の変更
- 管理者によるユーザー登録、JSONファイルの取り込み、直近の取り込み結果の確認

## 構成

| ディレクトリ | 内容 |
| --- | --- |
| `frontend/` | React、TypeScript、Vite、Tailwind CSS、Recharts |
| `backend/` | FastAPI。Cognitoとの認証、PostgreSQLへの接続、スコア計算を担当 |
| `supabase/` | PostgreSQLのマイグレーション |
| `.github/workflows/` | フロントエンドのテスト・lint・ビルド、npmの脆弱性チェック、秘密情報のスキャン |

## ローカルで起動する

Docker Composeと、接続先のCognito・Supabaseが必要です。

1. 接続先のDBに `supabase/migrations/` のマイグレーションを適用します。マイグレーションでテーブルが作成されます。ランキングや企業比較を試すには、別途、確認用データの取り込みが必要です。
2. Cognitoのユーザープールとアプリクライアントを用意します。最初の管理者は、Cognitoユーザーの `sub` とDBの `users.cognito_sub` を一致させ、DB側の `role` を `admin` として登録します。
3. `backend/.env.example` を `backend/.env` にコピーし、以下の値を設定します。

   | 変数 | 用途 |
   | --- | --- |
   | `DATABASE_URL` | SupabaseのPostgreSQL接続先 |
   | `AWS_DEFAULT_REGION` | Cognitoのリージョン |
   | `COGNITO_USER_POOL_ID` | CognitoのユーザープールID |
   | `COGNITO_CLIENT_ID` | CognitoのアプリクライアントID |
   | `COGNITO_CLIENT_SECRET` | Cognitoのアプリクライアントシークレット |
   | `TOKEN_ENCRYPTION_KEY` | トークンの暗号化に使うFernet鍵 |

4. Cognitoへのアクセスに使うAWS一時認証情報を `~/.aws/kabukurabe-dev.env` に用意します。環境変数の実値や認証情報はGitに登録しません。
5. リポジトリ直下で起動します。

   ```bash
   docker compose up --build
   ```

   - アプリ: http://localhost:5173
   - APIドキュメント: http://localhost:8000/docs

## フロントエンドの確認

Node.js 24を使い、`frontend/` で実行します。

```bash
npm ci --ignore-scripts
npm run test:run
npm run lint
npm run build
```