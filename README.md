# Pixel Studio

ゲーム向けドット絵の制作ツールです。キャラクター・オブジェクト・背景・タイルセットの生成から、アニメーション制作、ゲーム向け素材の書き出しまでを一貫して行うことを目指しています。Webアプリとデスクトップアプリ（Tauri）の両方で動作します。

現在はPhase 1（アプリケーション基盤）まで実装しています。AI生成・アニメーション・書き出しは未実装です。

## 現在できること

- プロジェクトの作成・一覧・読み込み・情報の編集・削除
- PNGを素材として追加し、カテゴリ別に一覧表示・名称変更・削除
- 透明部分のチェッカーボードとピクセルグリッドを使った画像プレビュー

## 開発

Node.js 22.12以上が必要です。

```bash
npm install
```

```bash
npm run dev
```

デスクトップ版の起動には、Rustと[Tauriの前提パッケージ](https://v2.tauri.app/start/prerequisites/)も必要です。

```bash
npm run tauri dev
```

| コマンド | 内容 |
| --- | --- |
| `npm test` | Vitestによるテスト |
| `npm run typecheck` | 型検査 |
| `npm run lint` | oxlintによる静的検査 |
| `npm run build` | Web版のビルド（`dist/`） |
| `npm run tauri build` | デスクトップ版のビルド |

## データの保存先

- Web版：ブラウザのIndexedDB。サイトデータを消去すると失われます。
- デスクトップ版：OSのアプリデータ領域にある`projects/`。実際の場所はプロジェクト一覧の画面に表示されます。

設計とデータ形式は[docs/architecture.md](docs/architecture.md)を参照してください。
