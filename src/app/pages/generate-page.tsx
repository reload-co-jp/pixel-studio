import { useCallback, useState } from "react"
import type { Asset } from "../../domain/asset/asset"
import { type Generation, referenceMimeType } from "../../domain/generation/generation"
import type { ProjectContents } from "../../domain/project/project"
import type { ProjectRepository } from "../../infrastructure/storage/project-repository"
import { MAX_PROMPT_LENGTH } from "../../schemas/generation"
import { buildPrompt } from "../../services/ai/prompt/build-prompt"
import { PROVIDERS, selectModel } from "../../services/ai/providers"
import { CandidateGrid } from "../components/candidate-grid"
import { FormDialog } from "../components/form-dialog"
import { type GenerationDraft, GenerationForm } from "../components/generation-form"
import { NameDialog } from "../components/name-dialog"
import { ErrorNotice, IssueList } from "../components/notices"
import { Thumbnail } from "../components/thumbnail"
import { useGeneration } from "../hooks/use-generation"
import { projectHref, SETTINGS_HREF } from "../hooks/use-hash-route"
import { useLoad } from "../hooks/use-load"
import { useRuntime } from "../hooks/use-runtime"
import { useSubmit } from "../hooks/use-submit"
import { ASSET_KIND_LABELS, formatDate } from "../labels"
import { button, muted, notice, row, stack, truncate } from "../styles/common.css"
import * as styles from "./generate-page.css"
import * as layout from "./project-page.css"

const DEFAULT_COUNT = 2

const createDraft = async (
  repository: ProjectRepository,
  { project, style, palette }: ProjectContents,
  source: Asset | undefined,
): Promise<GenerationDraft> => {
  const base = {
    prompt: "",
    targetSize: style.defaultCanvas,
    palette: palette.colors,
    count: DEFAULT_COUNT,
    references: [],
  }
  if (!source || source.kind === "tileset") {
    return { ...base, kind: "character", transparent: true, source: null }
  }
  const image = {
    mimeType: "image/png",
    bytes: await repository.readImage(project.id, source.image),
  } as const
  const ownPalette = source.kind === "character" ? source.palette : []
  return {
    ...base,
    kind: source.kind,
    palette: ownPalette.length > 0 ? ownPalette : base.palette,
    transparent: source.kind !== "background",
    source: { assetId: source.id, image },
  }
}

const restoreDraft = async (
  repository: ProjectRepository,
  projectId: string,
  generation: Generation,
): Promise<GenerationDraft> => {
  const images = await Promise.all(
    generation.references.map(async (path) => ({
      mimeType: referenceMimeType(path),
      bytes: await repository.readImage(projectId, path),
    })),
  )
  const { kind, prompt, targetSize, transparent, palette, sourceAssetId } = generation
  const [first, ...rest] = images
  const editing = sourceAssetId !== null && first !== undefined
  return {
    kind,
    prompt,
    targetSize,
    transparent,
    palette,
    count: DEFAULT_COUNT,
    source: editing ? { assetId: sourceAssetId, image: first } : null,
    references: editing ? rest : images,
  }
}

type Props = { projectId: string; sourceAssetId: string | undefined }
type OpenDialog =
  | { type: "save"; generation: Generation; index: number }
  | { type: "delete"; generation: Generation }

export const GeneratePage = ({ projectId, sourceAssetId }: Props) => {
  const { repository, generations, settings } = useRuntime()
  const [{ provider, model: modelId, apiKey }] = useState(() => settings.load())
  const model = selectModel({ provider, model: modelId })
  const { data, error, reload } = useLoad(
    useCallback(
      async (signal) => {
        const contents = await repository.load(projectId, { signal })
        const history = await generations.list(projectId, { signal })
        const source = contents.assets.find(({ id }) => id === sourceAssetId)
        return { contents, history, draft: await createDraft(repository, contents, source) }
      },
      [repository, generations, projectId, sourceAssetId],
    ),
  )
  const { running, generation, failure, start, show } = useGeneration(projectId)
  const [restored, setRestored] = useState<{ key: number; draft: GenerationDraft }>()
  const [dialog, setDialog] = useState<OpenDialog>()
  const { error: restoreError, submit: restore } = useSubmit()

  if (!data) {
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

  const { contents, history } = data
  const { project, style, assets } = contents
  const close = (): void => setDialog(undefined)

  const generate = async (draft: GenerationDraft): Promise<void> => {
    const { count, source, references: others, ...values } = draft
    const references = source ? [source.image, ...others] : others
    const input = { ...values, sourceAssetId: source?.assetId ?? null }
    const character = assets.find(({ id }) => id === source?.assetId)
    await start({
      provider: PROVIDERS[provider].create({ apiKey, model: model.id }),
      engine: { provider, model: model.id },
      input,
      references,
      count,
      prompt: buildPrompt(input, {
        projectStyle: style.prompt,
        characterNotes:
          character?.kind === "character"
            ? [character.appearance, character.stylePrompt].filter(Boolean).join("\n")
            : "",
        referenceCount: references.length,
      }).slice(0, MAX_PROMPT_LENGTH * 4),
    })
    reload()
  }

  return (
    <div className={layout.page}>
      <header className={layout.header}>
        <a className={layout.back} href={projectHref(projectId)}>
          プロジェクトへ
        </a>
        <h1 className={`${layout.title} ${truncate}`}>AI生成：{project.name}</h1>
        <span className={muted}>{model.label}</span>
        <a className={button.normal} href={SETTINGS_HREF}>
          設定
        </a>
      </header>
      <div className={styles.workspace}>
        <aside className={styles.formPanel} aria-label="生成条件">
          <GenerationForm
            key={restored?.key ?? 0}
            initial={restored?.draft ?? data.draft}
            supportsTransparency={model.supportsTransparency}
            disabled={running !== undefined || apiKey === ""}
            onSubmit={(draft) => void generate(draft)}
          />
        </aside>
        <main className={styles.results}>
          {apiKey === "" && (
            <p role="alert" className={notice.error}>
              生成にはAPIキーが必要です。
              <a className={layout.back} href={SETTINGS_HREF}>
                設定画面でAPIキーを登録
              </a>
            </p>
          )}
          {error !== undefined && <ErrorNotice error={error} onRetry={reload} />}
          {running && (
            <div role="status" className={stack}>
              <p>
                生成中… {running.done}/{running.total}枚完了
              </p>
              <progress className={styles.progress} value={running.done} max={running.total} />
              <div>
                <button
                  type="button"
                  className={button.normal}
                  onClick={() => running.controller.abort()}
                >
                  生成をキャンセル
                </button>
              </div>
            </div>
          )}
          {failure && (
            <div role="alert" className={`${notice.error} ${stack}`}>
              <div>
                <p>{failure.retry.count}枚の生成に失敗しました。</p>
                {failure.reasons.map((reason) => (
                  <p key={reason}>{reason}</p>
                ))}
              </div>
              <div>
                <button
                  type="button"
                  className={button.normal}
                  onClick={() => void start(failure.retry).then(reload)}
                >
                  失敗した分を再試行
                </button>
              </div>
            </div>
          )}
          {generation && (
            <section className={stack} aria-label="生成結果">
              <h2>生成結果</h2>
              <p className={muted}>{generation.prompt}</p>
              <CandidateGrid
                projectId={projectId}
                generation={generation}
                assetIds={new Set(assets.map(({ id }) => id))}
                disabled={running !== undefined}
                onSave={(index) => setDialog({ type: "save", generation, index })}
              />
            </section>
          )}
          <section aria-label="生成履歴" className={stack}>
            <h2>生成履歴</h2>
            <IssueList issues={history.issues} />
            {restoreError && (
              <p role="alert" className={notice.error}>
                {restoreError}
              </p>
            )}
            {history.generations.length === 0 && (
              <p className={muted}>完成した候補は、素材に保存しなくてもここに残ります。</p>
            )}
            <ul>
              {history.generations.map((item) => (
                <li key={item.id} className={styles.historyItem}>
                  {item.candidates.map(({ image }) => (
                    <Thumbnail key={image} projectId={projectId} path={image} />
                  ))}
                  <div className={styles.historyText}>
                    <p className={truncate}>{item.prompt}</p>
                    <p className={muted}>
                      {ASSET_KIND_LABELS[item.kind]}・{formatDate(item.createdAt)}
                    </p>
                  </div>
                  <div className={row}>
                    <button
                      type="button"
                      className={button.normal}
                      disabled={running !== undefined}
                      onClick={() => show(item)}
                    >
                      候補を表示
                    </button>
                    <button
                      type="button"
                      className={button.normal}
                      onClick={() =>
                        void restore(async () => {
                          const draft = await restoreDraft(repository, projectId, item)
                          setRestored((previous) => ({ key: (previous?.key ?? 0) + 1, draft }))
                        })
                      }
                    >
                      条件を再利用
                    </button>
                    <button
                      type="button"
                      className={button.danger}
                      disabled={running !== undefined}
                      onClick={() => setDialog({ type: "delete", generation: item })}
                    >
                      削除
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </main>
      </div>

      {dialog?.type === "save" && (
        <NameDialog
          title="素材に保存"
          submitLabel="保存"
          initialName={dialog.generation.prompt.replace(/\s+/g, " ").slice(0, 30)}
          onClose={close}
          onSubmit={async (name) => {
            const { generation: target, index } = dialog
            const asset = await generations.saveAsAsset(projectId, target.id, index, name)
            show({
              ...target,
              candidates: target.candidates.map((candidate, position) =>
                position === index ? { ...candidate, assetId: asset.id } : candidate,
              ),
            })
            close()
            reload()
          }}
        />
      )}
      {dialog?.type === "delete" && (
        <FormDialog
          title="生成履歴を削除"
          submitLabel="削除する"
          danger
          onClose={close}
          onSubmit={async () => {
            await generations.remove(projectId, dialog.generation.id)
            if (generation?.id === dialog.generation.id) show(undefined)
            close()
            reload()
          }}
        >
          <p>
            候補{dialog.generation.candidates.length}
            枚と生成条件を削除します。元に戻せません。素材に保存した画像は残ります。
          </p>
        </FormDialog>
      )}
    </div>
  )
}
