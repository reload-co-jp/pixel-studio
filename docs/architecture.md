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
│   └── animations/<id>/{animation.json,frame-NNN.png,frame-NNN-2.png}
├── objects/<id>/{object.json,image.png}
├── backgrounds/<id>/{background.json,image.png}
├── tilesets/<id>/{tileset.json,tileset.png}
├── history/<id>/{generation.json,reference-N.*,candidate-N.png}
└── exports/<animation-id>/{名前.gif,名前.png,名前.json}
```

- すべてのJSONが`schemaVersion`を持ちます。アプリより新しいバージョンのファイルは開かず、更新を促します。
- 画像の参照は、プロジェクトルートからの相対パスです。`..`や絶対パスは検証で拒否します。
- `project.json`は素材の一覧を持ちません。各素材のディレクトリにあるJSONを唯一の情報源とし、不整合を防ぎます。
- IDはフォルダー名と一致している必要があります。
- 一部のJSONが壊れていても、残りは読み込みます。読み込めなかったファイルは画面に表示し、変更しません。
- アニメーションの一覧も`character.json`には持たず、`animations/`配下のJSONから読み取ります。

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

生成した候補は約1024pxのまま履歴に残します。`targetSize`は指定したドット数で、素材として保存するときの整形で使います。512px未満のPNGを参考画像にすると、整数倍に拡大して送ります。

テストでは`src/services/ai/providers/mock.ts`を使い、実APIは呼びません。

## 画像処理

`src/services/image/`の処理は、`RgbaImage`（幅・高さと、RGBA各8ビットの`Uint8Array`）を受け取り、新しい画像を返す関数です。DOMにもNode.jsにも依存しません。PNGの圧縮と展開には、両方の環境で動く`fast-png`を使います。

`processImage`が次の順に処理します。

1. 外周からつながる背景色を透明にする
2. 縦横比を保って、指定したキャンバスサイズにする
3. 半透明をなくす
4. 色数を減らすか、パレットの色に置き換える
5. 位置を合わせる
6. 結果を検証する

縮小方法の既定は、1マスの中で最も多い色を採用する方法です。AIの画像は、ドットの境目がマス目とずれることや、境目がにじむことが多いためです。

時間のかかる処理は`IMAGE_TASKS`（`image-processor.ts`）に登録します。画面からは`ImageProcessor`を通してWeb Workerで実行し、UIスレッドを止めません。条件を変えると、実行中のWorkerを停止して処理し直します。

整形の結果は常に新しい素材として保存し、元の候補や素材は変更しません。

## アニメーション

フレームは1枚ずつ生成します。一部だけの再生成や、失敗した分だけの再試行ができるようにするためです。

1. 画像のないフレームだけを持つ`animation.json`を先に保存する。途中で終了しても、残りを後から生成できる。
2. `buildFramePrompt`が、動作のプリセット（`ACTION_PRESETS`）からフレームごとのポーズを指示する。
3. `normalizeFrame`が、背景の除去・縮小・基準画像の配色への変換・位置合わせを行う。
4. 1枚できるごとに保存する。

位置合わせでは、基準画像と最もよく重なる位置を探します。武器を振る動作などで外接する範囲が変わっても、体の位置がずれにくくなります。大きさは自動では変えません。しゃがむ動作などと区別できないためで、基準画像と高さが大きく違うフレームは画面に警告を表示します。

再生成した画像は`variants`に追加し、前の画像も残します。位置の調整は`offsetX`・`offsetY`に記録し、再生と書き出しのときに反映します。

書き出したファイルは`exports/`に保存します。Web版では、あわせてダウンロードします。GIFの時間は10ミリ秒単位のため、累計がFPSに合うようにフレームごとに割り振ります。

## タイルの接続ルール

タイルの接続ルールは`scheme`で種類を区別します。現在は上下左右の地形名を持つ`edge4`だけです。Wang TilesやBlob 47は、`src/schemas/tileset.ts`のunionに要素を追加して対応します。
