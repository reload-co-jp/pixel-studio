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

Tauriに許可するファイル操作は、アプリデータ領域と、利用者がダイアログで選んだ場所だけです（`src-tauri/capabilities/default.json`）。選んだ場所の許可は、`tauri-plugin-persisted-scope`が次回の起動後も維持します。

デスクトップ版の保存先は変更できます。変更すると`createRuntime`をやり直し、新しい保存先の`Runtime`に切り替えます。進行中の生成は、元の保存先への保存を続けます。指定した保存先を開けない場合は、標準の保存先を使い、画面で知らせます。

## ZIPの入出力

`ProjectArchive`が、プロジェクトのフォルダーをそのままZIPにします。読み込むときは次のように扱います。

- IDを付け直し、新しいプロジェクトとして追加する。既存のプロジェクトは上書きしない。
- 安全でないパス、大きすぎるデータ、`project.json`のないZIPを拒否する。
- JSON・画像以外のファイルは取り込まず、名前を画面に表示する。
- `project.json`を最後に書く。途中で失敗またはキャンセルした場合は、書いた分を消す。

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
│   └── tiles/tile-NNN-N.png
├── history/<id>/{generation.json,reference-N.*,candidate-N.png}
└── exports/<animation-idまたはtileset-id>/{名前.gif,名前.png,名前.json}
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
2. `src/schemas/settings.ts`の`provider`に名前を加える。Tauriで通信できるよう、`src-tauri/tauri.conf.json`の`connect-src`にも接続先を加える。CORSに対応していないサービスは、代わりに`src-tauri/capabilities/default.json`の`http:default`と、`vite.config.ts`の中継に加える。

生成の流れは次のとおりです。

- `buildPrompt`が、入力内容に共通スタイル・パレット・仕上がりのドット数・編集元の情報を加えます。
- `generateCandidates`が候補を並行して生成します。一部が失敗しても、成功した候補は残します。
- 候補は1枚完成するごとに`history/`へ保存します。素材に保存しなかった候補も、履歴を削除するまで残ります。
- 生成中に画面を離れても処理は続きます。止めるにはキャンセル操作が必要です。

GeminiはInteractions APIを直接呼び出します。`Api-Revision`ヘッダーはブラウザのCORSで拒否されるため送りません。`store: false`を指定し、Google側にInteractionを保存させません。

Cloudflare Workers AIはCORSに対応していません。デスクトップ版ではTauriのHTTPプラグインを通し、Web版ではViteのサーバーの`/cloudflare-api`を経由します。参考画像は512×512より小さいものだけを受け付けるため、送る直前に縮小し、透明部分を白で塗ります。応答がPNGでない場合はPNGに変換します。

APIキーはProviderごとに分けて保存し、別のサービスへ送らないようにします。

生成した候補は約1024pxのまま履歴に残します。`targetSize`は指定したドット数で、素材として保存するときの整形で使います。小さなPNGを参考画像にすると、512px未満に収まる範囲で整数倍に拡大して送ります。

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

## タイルセット

アトラス（`tileset.png`）を1枚の画像として持ち、各マスの情報を`tileset.json`の`tiles`に記録します。番号は左上から行ごとに数えます。行は下にだけ追加できるため、既存のタイルの番号は変わりません。

1. `buildTilePrompt`が、カテゴリと接続ルールに応じた指示を作る。同じタイルセットのタイルを最大2枚、絵柄を揃えるための参考として渡す。
2. `normalizeTile`がタイルサイズに縮小し、パレットに合わせる。接続しないタイルは背景を透明にする。
3. `TilesetRepository`が画像を`tiles/`に保存し、アトラスの該当するマスを置き換える。

再生成した画像は`variants`に追加し、前の画像も残します。取り込んだアトラスのマスを初めて置き換えるときは、元の絵も`variants`に保存します。

### 接続ルール

接続ルールは`scheme`で種類を区別します。現在は上下左右の地形名を持つ`edge4`だけです。Wang TilesやBlob 47は、`src/schemas/tileset.ts`のunionに要素を追加して対応します。装飾物のように単独で置くタイルの接続ルールは`null`です。

### 境界検査

`inspectTileset`が、接続ルールでつながるすべての組み合わせ（同じタイルどうしを含む）を調べます。境目を挟む1列の色の差が、タイル内部の隣り合う列の差と比べて大きいときに報告します。模様の細かいタイルを誤って報告しないよう、内部の差を基準にしています。接続するのに透明な部分があるタイルも報告します。
