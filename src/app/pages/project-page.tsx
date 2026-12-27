import { useCallback, useEffect, useState } from "react"
import { ASSET_KINDS, type Asset, type AssetKind } from "../../domain/asset/asset"
import { CharacterDialog } from "../components/character-dialog"
import { ExportProjectDialog } from "../components/export-project-dialog"
import { FormDialog } from "../components/form-dialog"
import { ImportAssetDialog } from "../components/import-asset-dialog"
import { NameDialog } from "../components/name-dialog"
import { ErrorNotice, IssueList } from "../components/notices"
import { PixelPreview } from "../components/pixel-preview"
import { ProjectFormDialog } from "../components/project-form-dialog"
import { StyleDialog } from "../components/style-dialog"
import { TilesetDialog } from "../components/tileset-dialog"
import { Thumbnail } from "../components/thumbnail"
import { animateHref, generateHref, processHref, PROJECTS_HREF, tilesHref } from "../hooks/use-hash-route"
import { useImageUrl } from "../hooks/use-image-url"
import { useLoad } from "../hooks/use-load"
import { useRuntime } from "../hooks/use-runtime"
import { ASSET_KIND_LABELS, formatDate } from "../labels"
import { button, muted, notice, numeric, row, truncate } from "../styles/common.css"
import * as styles from "./project-page.css"

type OpenDialog = "edit" | "style" | "character" | "tileset" | "import" | "rename" | "delete" | "export"

const describe = (asset: Asset): string =>
  asset.kind === "tileset"
    ? `${asset.size.width}×${asset.size.height}・タイル${asset.tileSize}px`
    : `${asset.size.width}×${asset.size.height}`

const AssetPreview = ({ projectId, asset }: { projectId: string; asset: Asset }) => (
  <PixelPreview
    label="画像プレビュー"
    name={asset.name}
    size={asset.size}
    {...useImageUrl(projectId, asset.image)}
  />
)

export const ProjectPage = ({ id }: { id: string }) => {
  const { repository } = useRuntime()
  const { data, error, loading, reload } = useLoad(
    useCallback((signal) => repository.load(id, { signal }), [repository, id]),
  )
  const [filter, setFilter] = useState<AssetKind>()
  const [selectedId, setSelectedId] = useState<string>()
  const [dialog, setDialog] = useState<OpenDialog>()
  const [message, setMessage] = useState<string>()

  const loadedId = data?.project.id
  useEffect(() => {
    // 並び順の記録に失敗しても編集には影響しないため、利用者には通知しない。
    if (loadedId) repository.markOpened(loadedId).catch(() => undefined)
  }, [repository, loadedId])

  if (!data) {
    return (
      <main className={styles.messages}>
        <a className={styles.back} href={PROJECTS_HREF}>
          プロジェクト一覧へ
        </a>
        {error !== undefined && <ErrorNotice error={error} onRetry={reload} />}
        {loading && <p role="status">プロジェクトを読み込み中…</p>}
      </main>
    )
  }

  const { project, style, palette, assets, issues } = data
  const visible = filter ? assets.filter(({ kind }) => kind === filter) : assets
  const selected = visible.find((asset) => asset.id === selectedId) ?? visible[0]
  const close = (): void => setDialog(undefined)

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <a className={styles.back} href={PROJECTS_HREF}>
          プロジェクト一覧へ
        </a>
        <h1 className={`${styles.title} ${truncate}`}>{project.name}</h1>
        <button type="button" className={button.normal} onClick={() => setDialog("edit")}>
          プロジェクト情報
        </button>
        <button type="button" className={button.normal} onClick={() => setDialog("style")}>
          共通スタイル
        </button>
        <button type="button" className={button.normal} onClick={() => setDialog("export")}>
          ZIPで書き出す
        </button>
        <button type="button" className={button.normal} onClick={() => setDialog("import")}>
          PNGを追加
        </button>
        <button type="button" className={button.normal} onClick={() => setDialog("tileset")}>
          タイルセットを作成
        </button>
        <a className={button.primary} href={generateHref(project.id)}>
          AIで生成
        </a>
      </header>

      {(error !== undefined || issues.length > 0) && (
        <div className={styles.messages}>
          {error !== undefined && <ErrorNotice error={error} onRetry={reload} />}
          <IssueList issues={issues} />
        </div>
      )}

      {message && (
        <p role="status" className={styles.messages}>
          {message}
        </p>
      )}

      <div className={styles.workspace}>
        <aside className={styles.sidebar} aria-label="素材一覧">
          <div className={styles.filters} role="group" aria-label="カテゴリ">
            {[undefined, ...ASSET_KINDS].map((kind) => (
              <button
                key={kind ?? "all"}
                type="button"
                className={styles.filter}
                aria-pressed={filter === kind}
                onClick={() => setFilter(kind)}
              >
                {kind ? ASSET_KIND_LABELS[kind] : "すべて"}{" "}
                {kind ? assets.filter((asset) => asset.kind === kind).length : assets.length}
              </button>
            ))}
          </div>
          <ul className={styles.assetList}>
            {visible.map((asset) => (
              <li key={asset.id}>
                <button
                  type="button"
                  className={styles.assetItem}
                  aria-current={asset === selected}
                  onClick={() => setSelectedId(asset.id)}
                >
                  <Thumbnail projectId={project.id} path={asset.image} />
                  <span className={styles.assetLabel}>
                    <span className={truncate}>{asset.name}</span>
                    <span className={`${muted} ${truncate}`}>
                      {ASSET_KIND_LABELS[asset.kind]}・{describe(asset)}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </aside>

        {selected ? (
          <main className={styles.main}>
            <AssetPreview key={selected.id} projectId={project.id} asset={selected} />
            <section className={styles.details} aria-label="素材詳細">
              <div className={styles.detailText}>
                <h2>{selected.name}</h2>
                {selected.description && <p>{selected.description}</p>}
                <p className={muted}>
                  {ASSET_KIND_LABELS[selected.kind]}・
                  <span className={numeric}>{describe(selected)}</span>・
                  {formatDate(selected.createdAt)}作成
                </p>
              </div>
              <div className={row}>
                {selected.kind === "character" && (
                  <>
                    <a
                      className={button.primary}
                      href={animateHref(project.id, selected.id)}
                    >
                      アニメーション
                    </a>
                    <button
                      type="button"
                      className={button.normal}
                      onClick={() => setDialog("character")}
                    >
                      キャラクター情報
                    </button>
                  </>
                )}
                {selected.kind === "tileset" && (
                  <a className={button.primary} href={tilesHref(project.id, selected.id)}>
                    タイルを編集
                  </a>
                )}
                {selected.kind !== "tileset" && (
                  <>
                    <a className={button.normal} href={generateHref(project.id, selected.id)}>
                      AIで編集
                    </a>
                    <a
                      className={button.normal}
                      href={processHref(project.id, { type: "asset", assetId: selected.id })}
                    >
                      整形
                    </a>
                  </>
                )}
                <button type="button" className={button.normal} onClick={() => setDialog("rename")}>
                  名前を変更
                </button>
                <button type="button" className={button.danger} onClick={() => setDialog("delete")}>
                  削除
                </button>
              </div>
            </section>
          </main>
        ) : (
          <main className={notice.empty}>
            <p>
              {filter
                ? `${ASSET_KIND_LABELS[filter]}の素材はまだありません。`
                : "素材はまだありません。AIで生成するか、PNG画像を追加してください。"}
            </p>
          </main>
        )}
      </div>

      {dialog === "edit" && (
        <ProjectFormDialog
          title="プロジェクト情報"
          submitLabel="保存"
          initial={project}
          onClose={close}
          onSubmit={async (input) => {
            await repository.update(project.id, input)
            close()
            reload()
          }}
        />
      )}
      {dialog === "style" && (
        <StyleDialog
          style={style}
          palette={palette}
          onClose={close}
          onSubmit={async (input) => {
            await repository.updateStyle(project.id, input)
            close()
            reload()
          }}
        />
      )}
      {dialog === "character" && selected?.kind === "character" && (
        <CharacterDialog
          character={selected}
          onClose={close}
          onSubmit={async (input) => {
            await repository.updateCharacter(project.id, selected.id, input)
            close()
            reload()
          }}
        />
      )}
      {dialog === "tileset" && (
        <TilesetDialog
          onClose={close}
          onSubmit={async (input, png) => {
            const asset = await repository.addAsset(project.id, input, png)
            window.location.hash = tilesHref(project.id, asset.id)
          }}
        />
      )}
      {dialog === "export" && (
        <ExportProjectDialog
          projectId={project.id}
          onClose={close}
          onSaved={(text) => {
            setMessage(text)
            close()
          }}
        />
      )}
      {dialog === "import" && (
        <ImportAssetDialog
          initialKind={filter ?? "character"}
          onClose={close}
          onSubmit={async (input, png) => {
            const asset = await repository.addAsset(project.id, input, png)
            // 追加した素材が絞り込みで隠れないようにする。
            if (filter) setFilter(asset.kind)
            setSelectedId(asset.id)
            close()
            reload()
          }}
        />
      )}
      {dialog === "rename" && selected && (
        <NameDialog
          title="素材名を変更"
          submitLabel="変更"
          initialName={selected.name}
          onClose={close}
          onSubmit={async (name) => {
            await repository.renameAsset(project.id, selected, name)
            close()
            reload()
          }}
        />
      )}
      {dialog === "delete" && selected && (
        <FormDialog
          title="素材を削除"
          submitLabel="削除する"
          danger
          onClose={close}
          onSubmit={async () => {
            await repository.removeAsset(project.id, selected)
            close()
            reload()
          }}
        >
          <p>「{selected.name}」{selected.kind === "character" && "と、そのアニメーションすべて"}を削除します。元に戻せません。</p>
        </FormDialog>
      )}
    </div>
  )
}
