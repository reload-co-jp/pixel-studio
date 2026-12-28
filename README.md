# Pixel Studio

ゲーム向けドット絵の制作ツールです。キャラクター・オブジェクト・背景・タイルセットの生成から、アニメーション制作、ゲーム向け素材の書き出しまでを一貫して行うことを目指しています。Webアプリとデスクトップアプリ（Tauri）の両方で動作します。

## 現在できること

- プロジェクトの作成・一覧・読み込み・情報の編集・削除
- PNGを素材として追加し、カテゴリ別に一覧表示・名称変更・削除
- Cloudflare Workers AIまたはGoogle GeminiによるAI生成（キャラクター・オブジェクト・背景）。参考画像、候補の複数生成、既存素材の編集に対応
- 画像の整形（指定したドット数への縮小、背景の透過、減色、パレット変換、位置合わせ、検証）
- キャラクターの基準画像から、7種類の動作または自由に指定した動作のアニメーションを生成
- フレーム単位の再生成・画像の選択・位置調整と、再生プレビュー
- GIFとスプライトシート（PNG・JSON）の書き出し
- 9種類のカテゴリのタイル生成と、タイル単位の再生成・画像の選択
- 上下左右の接続ルールの管理と、タイルの境目の自動検査
- タイルアトラス（PNG・JSON）の書き出し
- プロジェクト全体のZIPでの書き出しと読み込み（Web版とデスクトップ版の間でも移せます）
- 生成履歴の保存と、過去の条件の再利用
- プロジェクト共通のスタイルとパレットの設定
- 透明部分のチェッカーボードとピクセルグリッドを使った画像プレビュー

## AI生成の準備

設定画面でAIサービスを選び、キーを登録します。

### Cloudflare Workers AI（無料枠あり）

[Workers AIの画面](https://dash.cloudflare.com/?to=/:account/ai/workers-ai)で「Use REST API」を開き、APIトークンとアカウントIDを取得します。

[無料枠](https://developers.cloudflare.com/workers-ai/platform/pricing/)は1日10,000 Neuronsで、FLUX.2 klein 4Bなら約90枚、9Bなら約7枚にあたります。日本時間の午前9時に回復します。Workersの無料プランでは、使い切っても課金されずエラーになります。生成した画像の利用条件は、[Black Forest Labsの規約](https://bfl.ai/legal/terms-of-service)を確認してください。

CloudflareのAPIはブラウザから直接呼び出せません。Web版では`pnpm dev`か`pnpm preview`のサーバーが中継します。`dist/`を静的サーバーに配置した場合は使えません。デスクトップ版にはこの制限がありません。

### Google Gemini（有料）

[Google AI Studio](https://aistudio.google.com/api-keys)でキーを取得します。画像生成に無料枠はないため、キーのプロジェクトに課金を設定してください。画像1枚ごとに利用料金がかかります。

### キーの保存

APIキーはプロジェクトのデータには含まれません。標準ではアプリを閉じると消えます。「この端末に保存する」を選ぶと、ブラウザまたはデスクトップ版のWebViewのlocalStorageに、暗号化せずに保存します。

## 開発

Node.js 22.12以上とpnpmが必要です。pnpmのバージョンは`package.json`の`packageManager`で固定しています。Corepackを有効にすると、指定のバージョンが使われます。

```bash
corepack enable
```

```bash
pnpm install
```

```bash
pnpm dev
```

デスクトップ版の起動には、Rustと[Tauriの前提パッケージ](https://v2.tauri.app/start/prerequisites/)も必要です。

```bash
pnpm tauri dev
```

| コマンド | 内容 |
| --- | --- |
| `pnpm test` | Vitestによるテスト |
| `pnpm typecheck` | 型検査 |
| `pnpm lint` | oxlintによる静的検査 |
| `pnpm build` | Web版のビルド（`dist/`） |
| `pnpm tauri build` | デスクトップ版のビルド（`src-tauri/target/release/bundle/`） |

## 配布

Web版は、`pnpm build`で作った`dist/`を静的ファイルとして配信します。サブディレクトリにも配置できます。

デスクトップ版は、配布先と同じOSでビルドします。GitHub Actionsの`build`ワークフロー（`.github/workflows/build.yml`）を手動で実行すると、Web版と、Windows・macOS・Linux版をまとめて作れます。手動で実行するには、ワークフローのファイルがデフォルトブランチにある必要があります。

コード署名はしていません。WindowsとmacOSでは、初めて開くときに警告が表示されます。一般に配布する場合は、証明書を用意して[Tauriの署名の設定](https://v2.tauri.app/distribute/)をしてください。

バージョンは`package.json`の`version`で管理します。

## データの保存先

- Web版：ブラウザのIndexedDB。サイトデータを消去すると失われるため、ZIPで控えを残してください。
- デスクトップ版：OSのアプリデータ領域にある`projects/`。設定画面で別のフォルダーに変えられます。変えても既存のプロジェクトは移動しません。

設計とデータ形式は[docs/architecture.md](docs/architecture.md)を参照してください。
