import { useCallback, useMemo, useState } from "react"
import type { AssetInput, Size } from "../../domain/asset/asset"
import type { GenerationKind } from "../../domain/generation/generation"
import { formatPalette, parsePalette } from "../../domain/project/palette"
import type { Runtime } from "../../infrastructure/runtime/runtime"
import type { ImageReport } from "../../services/image/inspect"
import { AppError } from "../../shared/errors"
import { NameDialog } from "../components/name-dialog"
import { ErrorNotice } from "../components/notices"
import { PixelPreview } from "../components/pixel-preview"
import { type ProcessDraft, ProcessForm, toProcessOptions } from "../components/process-form"
import { isValidTargetSize } from "../components/size-fields"
import { generateHref, type ProcessTarget, projectHref } from "../hooks/use-hash-route"
import { useLoad } from "../hooks/use-load"
import { useObjectUrl } from "../hooks/use-object-url"
import { useProcessedImage } from "../hooks/use-processed-image"
import { useRuntime } from "../hooks/use-runtime"
import { button, muted, notice, truncate } from "../styles/common.css"
import * as generateStyles from "./generate-page.css"
import * as styles from "./process-page.css"
import * as layout from "./project-page.css"

type Output = { png: Uint8Array<ArrayBuffer>; size: Size }
type Subject = {
  name: string
  png: Uint8Array<ArrayBuffer>
  size: Size
  initial: ProcessDraft
  backHref: string
  save: (name: string, output: Output, palette: string[] | undefined) => Promise<unknown>
}

const createDraft = (
  kind: GenerationKind,
  size: Size,
  palette: string[],
  removesBackground: boolean,
): ProcessDraft => ({
  size,
  method: "dominant",
  fit: kind === "background" ? "cover" : "contain",
  removesBackground,
  tolerance: 32,
  colorMode: palette.length > 0 ? "palette" : "keep",
  maximumColors: 32,
  palette: formatPalette(palette),
  alignment: "none",
  offsetX: 0,
  offsetY: 0,
})

const loadSubject = async (
  { repository, generations }: Runtime,
  projectId: string,
  target: ProcessTarget,
  signal: AbortSignal,
): Promise<Subject> => {
  if (target.type === "candidate") {
    const { generationId, index } = target
    const history = await generations.list(projectId, { signal })
    const generation = history.generations.find(({ id }) => id === generationId)
    const candidate = generation?.candidates[index]
    if (!generation || !candidate) {
      throw new AppError("not-found", "整形する候補が見つかりません。")
    }
    const { kind, targetSize, palette, transparent, prompt } = generation
    const draft = createDraft(kind, targetSize, palette, transparent)
    return {
      name: prompt.replace(/\s+/g, " ").slice(0, 30),
      png: await repository.readImage(projectId, candidate.image),
      size: candidate.size,
      // AIの画像は近い色が大量に混ざるため、パレットがなければ色数を絞る。
      initial: palette.length > 0 ? draft : { ...draft, colorMode: "limit" },
      backHref: generateHref(projectId),
      save: (name, output) =>
        generations.saveAsAsset(projectId, generationId, index, name, output),
    }
  }

  const { assets, style } = await repository.load(projectId, { signal })
  const asset = assets.find(({ id }) => id === target.assetId)
  if (!asset || asset.kind === "tileset") {
    throw new AppError("not-found", "整形する素材が見つかりません。")
  }
  const size = isValidTargetSize(asset.size) ? asset.size : style.defaultCanvas
  return {
    name: asset.name,
    png: await repository.readImage(projectId, asset.image),
    size: asset.size,
    initial: createDraft(
      asset.kind,
      size,
      asset.kind === "character" ? asset.palette : [],
      false,
    ),
    backHref: projectHref(projectId),
    save: (name, output, palette) => {
      const base = { name, description: asset.description, size: output.size }
      const input: AssetInput =
        asset.kind === "character"
          ? {
              ...base,
              kind: "character",
              appearance: asset.appearance,
              stylePrompt: asset.stylePrompt,
              palette: palette ?? asset.palette,
            }
          : { ...base, kind: asset.kind }
      return repository.addAsset(projectId, input, output.png)
    },
  }
}

const ReportView = ({ report, fit }: { report: ImageReport; fit: ProcessDraft["fit"] }) => {
  const warnings = [
    report.isEmpty && "何も描かれていません。背景とみなす色の幅や位置を見直してください。",
    // 背景は端まで描かれているのが正しいため、隙間なく埋める場合は確認しない。
    report.touchesEdge &&
      fit === "contain" &&
      "絵がキャンバスの端に接しています。途中で切れていないか確認してください。",
  ].filter((value) => value !== false)
  return (
    <>
      <p>
        {report.size.width}×{report.size.height}・{report.colorCount}色・
        {report.hasTransparency ? "透明部分あり" : "透明部分なし"}
      </p>
      {warnings.map((warning) => (
        <p key={warning} role="alert">
          確認：{warning}
        </p>
      ))}
    </>
  )
}

const OutputPreview = ({ png, size }: Output) => (
  <PixelPreview
    label="整形後のプレビュー"
    name="整形後"
    size={size}
    url={useObjectUrl({ mimeType: "image/png", bytes: png })}
  />
)

const Editor = ({ projectId, subject }: { projectId: string; subject: Subject }) => {
  const { name, png, size, initial, backHref, save } = subject
  const [draft, setDraft] = useState(initial)
  const [saving, setSaving] = useState(false)
  const options = useMemo(() => toProcessOptions(draft), [draft])
  const { result, error, current } = useProcessedImage(png, options)
  const sourceUrl = useObjectUrl({ mimeType: "image/png", bytes: png })
  const canSave = current && result !== undefined && !result.report.isEmpty

  return (
    <div className={layout.page}>
      <header className={layout.header}>
        <a className={layout.back} href={backHref}>
          戻る
        </a>
        <h1 className={`${layout.title} ${truncate}`}>整形：{name}</h1>
        <button
          type="button"
          className={button.primary}
          disabled={!canSave}
          onClick={() => setSaving(true)}
        >
          新しい素材として保存
        </button>
      </header>
      <div className={generateStyles.workspace}>
        <aside className={generateStyles.formPanel} aria-label="整形の条件">
          <ProcessForm
            draft={draft}
            onChange={(values) => setDraft((previous) => ({ ...previous, ...values }))}
          />
        </aside>
        <main className={styles.main}>
          <div className={styles.comparison}>
            <div className={styles.pane}>
              <h2 className={styles.paneTitle}>
                整形前{" "}
                <span className={muted}>
                  {size.width}×{size.height}
                </span>
              </h2>
              <PixelPreview label="整形前のプレビュー" name="整形前" size={size} url={sourceUrl} />
            </div>
            <div className={styles.pane}>
              <h2 className={styles.paneTitle}>整形後</h2>
              {result && (
                <OutputPreview
                  key={`${result.report.size.width}x${result.report.size.height}`}
                  png={result.png}
                  size={result.report.size}
                />
              )}
            </div>
          </div>
          <div className={styles.report} aria-label="検証結果" role="group">
            {options === undefined ? (
              <p role="alert">入力内容を確認してください。</p>
            ) : !current ? (
              <p role="status">処理中…</p>
            ) : error ? (
              <p role="alert" className={notice.error}>
                {error}
              </p>
            ) : (
              result && <ReportView report={result.report} fit={options.fit} />
            )}
          </div>
        </main>
      </div>
      {saving && result && (
        <NameDialog
          title="新しい素材として保存"
          submitLabel="保存"
          initialName={name}
          onClose={() => setSaving(false)}
          onSubmit={async (value) => {
            await save(
              value,
              { png: result.png, size: result.report.size },
              draft.colorMode === "palette" ? parsePalette(draft.palette) : undefined,
            )
            window.location.hash = projectHref(projectId)
          }}
        />
      )}
    </div>
  )
}

type Props = { projectId: string; target: ProcessTarget }

export const ProcessPage = ({ projectId, target }: Props) => {
  const runtime = useRuntime()
  // 呼び出し側がkeyで作り直すため、対象は表示中に変わらない。
  const [initialTarget] = useState(target)
  const { data, error, reload } = useLoad(
    useCallback(
      (signal) => loadSubject(runtime, projectId, initialTarget, signal),
      [runtime, projectId, initialTarget],
    ),
  )
  if (data) return <Editor projectId={projectId} subject={data} />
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
