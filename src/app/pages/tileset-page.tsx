import { useCallback, useEffect, useMemo, useState } from "react"
import { canConnect, SIDES, type Tile, type Tileset } from "../../domain/tileset/tileset"
import { toFileName } from "../../infrastructure/export/exporter"
import type { TilesetContents } from "../../infrastructure/storage/tileset-repository"
import { MAX_IMAGE_SIDE } from "../../schemas/common"
import { PROVIDERS, selectModel } from "../../services/ai/providers"
import { decodePng, encodePng } from "../../services/image/png"
import { getTile } from "../../services/tileset/atlas"
import { exportTileset } from "../../services/tileset/export-tileset"
import type { TilesetReport } from "../../services/tileset/inspect-tileset"
import { toUserMessage } from "../../shared/errors"
import { ApiKeyNotice } from "../components/api-key-notice"
import { JobStatus } from "../components/job-status"
import { ErrorNotice } from "../components/notices"
import { TileEditor } from "../components/tile-editor"
import { TileForm } from "../components/tile-form"
import { TileGrid } from "../components/tile-grid"
import { TilesetReportView } from "../components/tileset-report"
import { projectHref } from "../hooks/use-hash-route"
import { useLoad } from "../hooks/use-load"
import { useObjectUrl } from "../hooks/use-object-url"
import { useRuntime } from "../hooks/use-runtime"
import { useSubmit } from "../hooks/use-submit"
import { type TileJob, useTileGeneration } from "../hooks/use-tile-generation"
import { button, muted, notice, row, stack, truncate } from "../styles/common.css"
import { columns as columnsStyle } from "./animate-page.css"
import * as generateStyles from "./generate-page.css"
import * as layout from "./project-page.css"

const MAX_NEIGHBORS = 2

/** 絵柄を揃えるために見せるタイル。つながる相手を優先し、対象自身は除く。 */
const pickNeighbors = (
  { tileset, atlas }: TilesetContents,
  { emptyTiles }: TilesetReport,
  target: Tile,
): Uint8Array<ArrayBuffer>[] => {
  const candidates = tileset.tiles.filter(
    ({ index }) => index !== target.index && !emptyTiles.includes(index),
  )
  const connects = (other: Tile): boolean => SIDES.some((side) => canConnect(target, side, other))
  const chosen = candidates
    .toSorted((a, b) => Number(connects(b)) - Number(connects(a)))
    .slice(0, MAX_NEIGHBORS)
  if (chosen.length === 0) return []
  const image = decodePng(atlas)
  return chosen.map(({ index }) => encodePng(getTile(image, tileset.tileSize, index)))
}

const useTilesetReport = (tileset: Tileset, atlas: Uint8Array) => {
  const { images } = useRuntime()
  const [state, setState] = useState<{ report?: TilesetReport; error?: string }>({})
  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    images.inspectTileset(atlas, tileset.tileSize, tileset.tiles, signal).then(
      (report) => {
        if (!signal.aborted) setState({ report })
      },
      (error: unknown) => {
        if (!signal.aborted) setState({ error: toUserMessage(error) })
      },
    )
    return () => controller.abort()
  }, [images, tileset, atlas])
  return state
}

type EditorProps = {
  projectId: string
  projectStyle: string
  projectPalette: string[]
  initial: TilesetContents
}

const Editor = ({ projectId, projectStyle, projectPalette, initial }: EditorProps) => {
  const { tilesets, exporter, settings } = useRuntime()
  const [{ provider, model: modelId, apiKey, accountId }] = useState(() => settings.load())
  const model = selectModel({ provider, model: modelId })
  const [contents, setContents] = useState(initial)
  const [selected, setSelected] = useState(0)
  const [message, setMessage] = useState<string>()
  const { busy, error, submit } = useSubmit()
  const { tileset, atlas } = contents
  const key = { projectId, id: tileset.id }
  const { report, error: reportError } = useTilesetReport(tileset, atlas)
  const { running, failure, start } = useTileGeneration(key, setContents)
  const url = useObjectUrl({ mimeType: "image/png", bytes: atlas })
  const problems = useMemo(
    () =>
      new Set([
        ...(report?.gapTiles ?? []),
        ...(report?.seams ?? []).flatMap(({ index, other }) => [index, other]),
      ]),
    [report],
  )
  const canGenerate = apiKey !== "" && running === undefined && report !== undefined
  const current = tileset.tiles.find(({ index }) => index === selected)

  const generate = (
    target: Tile,
    job: Pick<TileJob, "indexes" | "palette" | "references" | "instruction">,
  ): void => {
    if (!report) return
    const { category, connection, prompt } = target
    void start({
      ...job,
      provider: PROVIDERS[provider].create({ apiKey, accountId, model: model.id }),
      tileSize: tileset.tileSize,
      info: { category, connection, prompt },
      projectStyle,
      neighbors: pickNeighbors(contents, report, target),
    })
  }

  return (
    <div className={layout.page}>
      <header className={layout.header}>
        <a className={layout.back} href={projectHref(projectId)}>
          プロジェクトへ
        </a>
        <h1 className={`${layout.title} ${truncate}`}>タイルセット：{tileset.name}</h1>
        <span className={muted}>{tileset.tileSize}px</span>
        <button
          type="button"
          className={button.normal}
          disabled={
            busy ||
            running !== undefined ||
            tileset.size.height + tileset.tileSize > MAX_IMAGE_SIDE
          }
          onClick={() => void submit(async () => setContents(await tilesets.addRow(key)))}
        >
          行を追加
        </button>
        <button
          type="button"
          className={button.normal}
          disabled={busy || running !== undefined}
          onClick={() => {
            setMessage(undefined)
            void submit(async () => {
              const files = exportTileset(tileset, atlas, toFileName(tileset.name))
              setMessage(await exporter.save(projectId, tileset.id, files))
            })
          }}
        >
          PNG・JSONを書き出す
        </button>
      </header>
      <div className={generateStyles.workspace}>
        <aside className={generateStyles.formPanel}>
          <TileForm
            initialPalette={projectPalette}
            room={report?.emptyTiles.length ?? 0}
            disabled={!canGenerate}
            onSubmit={({ info, count, palette, references }) => {
              const indexes = report?.emptyTiles.slice(0, count) ?? []
              const [first] = indexes
              if (first === undefined) return
              setSelected(first)
              generate(
                { index: first, image: null, variants: [], ...info },
                { indexes, palette, references, instruction: "" },
              )
            }}
          />
        </aside>
        <main className={generateStyles.results}>
          {apiKey === "" && <ApiKeyNotice />}
          {[error, reportError].map(
            (text) =>
              text && (
                <p key={text} role="alert" className={notice.error}>
                  {text}
                </p>
              ),
          )}
          {message && <p role="status">{message}</p>}
          <JobStatus
            {...(running && { running })}
            {...(failure && { failure })}
            describe={({ indexes }) => `タイル${indexes.join("、")}`}
            onRetry={(job) => void start(job)}
          />
          <div className={columnsStyle}>
            <section className={stack} aria-label="タイル一覧">
              <TileGrid
                tileset={tileset}
                url={url}
                selected={selected}
                problems={problems}
                pending={running?.pending ?? []}
                onSelect={setSelected}
              />
              <p className={`${muted} ${row}`}>
                赤い枠は、境目が目立つか透明な部分のあるタイルです。
              </p>
            </section>
            {report && url && (
              <TileEditor
                // 保存や再生成で内容が変わったら、入力欄も新しい内容にする。
                key={`${selected}/${JSON.stringify(current)}`}
                projectId={projectId}
                tileset={tileset}
                url={url}
                index={selected}
                report={report}
                canGenerate={canGenerate}
                onSelect={setSelected}
                onSaveRule={async (rule) =>
                  setContents(await tilesets.updateTile(key, selected, rule))
                }
                onSelectImage={async (path) =>
                  setContents(await tilesets.selectTileImage(key, selected, path))
                }
                onGenerate={(tile, instruction) =>
                  generate(tile, {
                    indexes: [selected],
                    palette: projectPalette,
                    references: [],
                    instruction,
                  })
                }
              />
            )}
          </div>
          {report && url && (
            <TilesetReportView
              tileset={tileset}
              url={url}
              report={report}
              onSelect={setSelected}
            />
          )}
        </main>
      </div>
    </div>
  )
}

type Props = { projectId: string; tilesetId: string }

export const TilesetPage = ({ projectId, tilesetId }: Props) => {
  const { repository, tilesets } = useRuntime()
  const { data, error, reload } = useLoad(
    useCallback(
      async (signal) => {
        const { style, palette } = await repository.load(projectId, { signal })
        return { style, palette, contents: await tilesets.load({ projectId, id: tilesetId }) }
      },
      [repository, tilesets, projectId, tilesetId],
    ),
  )
  if (data) {
    return (
      <Editor
        projectId={projectId}
        projectStyle={data.style.prompt}
        projectPalette={data.palette.colors}
        initial={data.contents}
      />
    )
  }
  return (
    <main className={layout.messages}>
      <a className={layout.back} href={projectHref(projectId)}>
        プロジェクトへ
      </a>
      {error === undefined ? (
        <p role="status">読み込み中…</p>
      ) : (
        <ErrorNotice error={error} onRetry={reload} />
      )}
    </main>
  )
}
