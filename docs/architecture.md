# 設計

## 責務の分担

| ディレクトリ | 責務 |
| --- | --- |
| `src/app/` | 画面と操作（React、vanilla-extract） |
| `src/domain/` | プロジェクトと素材の型、生成規則、保存場所の定義 |
| `src/services/` | 画像処理など、UIに依存しない処理 |
| `src/infrastructure/` | 保存・読み込みと実行環境の差異の吸収 |
| `src/schemas/` | ZodによるJSONの定義と検証 |
| `src/shared/` | エラー・ID・パスの共通処理 |

型はZodスキーマから導出します。UIはファイルを直接操作せず、`ProjectRepository`を通して読み書きします。

## 保存

`ProjectRepository`は`StorageAdapter`だけに依存します。実装は`createRuntime`が実行環境に応じて選びます。

- `createIndexedDbStorage`：Web版。パスをキー、ファイルの内容を値として保存します。
- `createTauriStorage`：デスクトップ版。一時ファイルに書き終えてから本来の名前へ置き換えます。

どちらも書き込みに失敗したとき、既存のファイルは元の内容のまま残ります。新しいプロジェクトや素材は、画像などを先に書き、一覧の基準になるJSONを最後に書きます。

Tauriに許可するファイル操作は、アプリデータ領域の中だけです（`src-tauri/capabilities/default.json`）。

## データ形式

```
recent.json                      最近使った順の記録
projects/<project-id>/
├── project.json
├── style/{style,palette}.json
├── characters/<id>/{character.json,base.png}
├── objects/<id>/{object.json,image.png}
├── backgrounds/<id>/{background.json,image.png}
├── tilesets/<id>/{tileset.json,tileset.png}
└── history/<id>/{generation.json,reference-N.*,candidate-N.png}
```

- すべてのJSONが`schemaVersion`を持ちます。アプリより新しいバージョンのファイルは開かず、更新を促します。
- 画像の参照は、プロジェクトルートからの相対パスです。`..`や絶対パスは検証で拒否します。
- `project.json`は素材の一覧を持ちません。各素材のディレクトリにあるJSONを唯一の情報源とし、不整合を防ぎます。
- IDはフォルダー名と一致している必要があります。
- 一部のJSONが壊れていても、残りは読み込みます。読み込めなかったファイルは画面に表示し、変更しません。
- アニメーション（`animation.json`）はスキーマだけを定義しています。保存処理はPhase 4で追加します。

## AI生成

画面は`AiProvider`（`src/services/ai/provider.ts`）だけを通して生成します。Providerを追加するときは、次の2か所を変更します。

1. `src/services/ai/providers/`に`AiProviderDefinition`を実装し、`index.ts`の`PROVIDERS`に登録する。
2. `src/schemas/settings.ts`の`provider`に名前を加える。Tauriで通信できるよう、`src-tauri/tauri.conf.json`の`connect-src`にも接続先を加える。

生成の流れは次のとおりです。

- `buildPrompt`が、入力内容に共通スタイル・パレット・仕上がりのドット数・編集元の情報を加えます。
- `generateCandidates`が候補を並行して生成します。一部が失敗しても、成功した候補は残します。
- 候補は1枚完成するごとに`history/`へ保存します。素材に保存しなかった候補も、履歴を削除するまで残ります。
- 生成中に画面を離れても処理は続きます。止めるにはキャンセル操作が必要です。

GeminiはInteractions APIを直接呼び出します。`Api-Revision`ヘッダーはブラウザのCORSで拒否されるため送りません。`store: false`を指定し、Google側にInteractionを保存させません。

生成画像は約1024pxのまま保存します。`targetSize`は指定したドット数で、ドット単位への縮小はPhase 3で実装します。

テストでは`src/services/ai/providers/mock.ts`を使い、実APIは呼びません。

## タイルの接続ルール

タイルの接続ルールは`scheme`で種類を区別します。現在は上下左右の地形名を持つ`edge4`だけです。Wang TilesやBlob 47は、`src/schemas/tileset.ts`のunionに要素を追加して対応します。
