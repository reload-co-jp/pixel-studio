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
└── tilesets/<id>/{tileset.json,tileset.png}
```

- すべてのJSONが`schemaVersion`を持ちます。アプリより新しいバージョンのファイルは開かず、更新を促します。
- 画像の参照は、プロジェクトルートからの相対パスです。`..`や絶対パスは検証で拒否します。
- `project.json`は素材の一覧を持ちません。各素材のディレクトリにあるJSONを唯一の情報源とし、不整合を防ぎます。
- IDはフォルダー名と一致している必要があります。
- 一部のJSONが壊れていても、残りは読み込みます。読み込めなかったファイルは画面に表示し、変更しません。
- アニメーション（`animation.json`）はスキーマだけを定義しています。保存処理はPhase 4で追加します。

タイルの接続ルールは`scheme`で種類を区別します。現在は上下左右の地形名を持つ`edge4`だけです。Wang TilesやBlob 47は、`src/schemas/tileset.ts`のunionに要素を追加して対応します。
