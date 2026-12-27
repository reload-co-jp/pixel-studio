import { useCallback, useState } from "react"
import type { Animation } from "../../domain/animation/animation"
import { describeCharacter } from "../../services/ai/prompt/build-prompt"
import { PROVIDERS, selectModel } from "../../services/ai/providers"
import { AppError } from "../../shared/errors"
import { AnimationForm } from "../components/animation-form"
import { AnimationSettingsDialog } from "../components/animation-settings-dialog"
import { AnimationView } from "../components/animation-view"
import { ApiKeyNotice } from "../components/api-key-notice"
import { FormDialog } from "../components/form-dialog"
import { ErrorNotice, IssueList } from "../components/notices"
import { isValidTargetSize, MAX_TARGET_SIDE } from "../components/size-fields"
import { useFrameGeneration } from "../hooks/use-frame-generation"
import { animateHref, processHref, projectHref } from "../hooks/use-hash-route"
import { useLoad } from "../hooks/use-load"
import { useRuntime } from "../hooks/use-runtime"
import { useSubmit } from "../hooks/use-submit"
import { button, input, muted, notice, row, stack, truncate } from "../styles/common.css"
import * as styles from "./animate-page.css"
import * as generateStyles from "./generate-page.css"
import * as layout from "./project-page.css"

type Props = { projectId: string; characterId: string }

export const AnimatePage = ({ projectId, characterId }: Props) => {
  const { repository, animations, settings } = useRuntime()
  const [{ provider, model: modelId, apiKey }] = useState(() => settings.load())
  const model = selectModel({ provider, model: modelId })
  const { data, error, reload } = useLoad(
    useCallback(
      async (signal) => {
        const { project, style, assets } = await repository.load(projectId, { signal })
        const characters = assets.filter((asset) => asset.kind === "character")
        const character = characters.find(({ id }) => id === characterId)
        if (!character) throw new AppError("not-found", "キャラクターが見つかりません。")
        return {
          project,
          style,
          characters,
          character,
          basePng: await repository.readImage(projectId, character.image),
          saved: await animations.list(projectId, characterId, { signal }),
        }
      },
      [repository, animations, projectId, characterId],
    ),
  )
  /** 読み込んだ後に作成・変更したもの。読み込み結果より優先する。 */
  const [changed, setChanged] = useState<Record<string, Animation | null>>({})
  const [selectedId, setSelectedId] = useState<string>()
  const [dialog, setDialog] = useState<"settings" | "delete">()
  const { error: createError, submit } = useSubmit()

  const apply = (animation: Animation): void =>
    setChanged((previous) => ({ ...previous, [animation.id]: animation }))
  const { running, failure, start, clear } = useFrameGeneration(projectId, characterId, apply)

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

  const { project, style, characters, character, basePng, saved } = data
  const merged = new Map<string, Animation | null>(saved.animations.map((item) => [item.id, item]))
  for (const [id, animation] of Object.entries(changed)) merged.set(id, animation)
  const items = [...merged.values()].filter((item) => item !== null)
  const selected = items.find(({ id }) => id === selectedId) ?? items[0]
  const usable = isValidTargetSize(character.size)
  const canGenerate = usable && apiKey !== "" && running === undefined
  const close = (): void => setDialog(undefined)
  const key = (id: string) => ({ projectId, characterId, id })

  const generate = (
    animation: Animation,
    indexes: readonly number[],
    instruction: string,
  ): Promise<void> =>
    start({
      provider: PROVIDERS[provider].create({ apiKey, model: model.id }),
      animation,
      indexes,
      basePng,
      context: {
        projectStyle: style.prompt,
        characterNotes: describeCharacter(character),
        instruction,
        transparent: model.supportsTransparency,
      },
    })

  return (
    <div className={layout.page}>
      <header className={layout.header}>
        <a className={layout.back} href={projectHref(projectId)}>
          プロジェクトへ
        </a>
        <h1 className={`${layout.title} ${truncate}`}>アニメーション：{project.name}</h1>
        <label className={row}>
          キャラクター
          <select
            className={`${input} ${styles.characterSelect}`}
            value={characterId}
            onChange={(event) => {
              window.location.hash = animateHref(projectId, event.target.value)
            }}
          >
            {characters.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
      </header>
      <div className={generateStyles.workspace}>
        <aside className={generateStyles.formPanel}>
          <AnimationForm
            disabled={!canGenerate}
            onSubmit={(values) =>
              void submit(async () => {
                const animation = await animations.create(
                  projectId,
                  characterId,
                  values,
                  character.size,
                )
                apply(animation)
                setSelectedId(animation.id)
                // 生成の完了は待たず、進み具合は画面に表示する。
                void generate(animation, [...animation.frames.keys()], "")
              })
            }
          />
        </aside>
        <main className={generateStyles.results}>
          {!usable && (
            <p role="alert" className={notice.error}>
              基準画像が大きすぎるか小さすぎます（{character.size.width}×{character.size.height}
              ）。1辺を{MAX_TARGET_SIDE}ドット以下に
              <a
                className={layout.back}
                href={processHref(projectId, { type: "asset", assetId: characterId })}
              >
                整形
              </a>
              して、できた素材から始めてください。
            </p>
          )}
          {apiKey === "" && <ApiKeyNotice />}
          {createError && (
            <p role="alert" className={notice.error}>
              {createError}
            </p>
          )}
          <IssueList issues={saved.issues} />
          {running && (
            <div role="status" className={stack}>
              <p>
                生成中… {running.total - running.pending.length}/{running.total}枚完了
              </p>
              <progress
                className={generateStyles.progress}
                value={running.total - running.pending.length}
                max={running.total}
              />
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
                <p>
                  「{failure.retry.animation.name}」のフレーム
                  {failure.retry.indexes.map((index) => index + 1).join("、")}
                  の生成に失敗しました。
                </p>
                {failure.reasons.map((reason) => (
                  <p key={reason}>{reason}</p>
                ))}
              </div>
              <div>
                <button
                  type="button"
                  className={button.normal}
                  onClick={() => void start(failure.retry)}
                >
                  失敗した分を再試行
                </button>
              </div>
            </div>
          )}

          {items.length === 0 && (
            <p className={muted}>
              アニメーションはまだありません。動作を選んで生成してください。
            </p>
          )}
          {items.length > 0 && (
            <div className={styles.tabs} role="group" aria-label="アニメーション一覧">
              {items.map(({ id, name }) => (
                <button
                  key={id}
                  type="button"
                  className={layout.filter}
                  aria-pressed={id === selected?.id}
                  onClick={() => setSelectedId(id)}
                >
                  {name}
                </button>
              ))}
            </div>
          )}
          {selected && (
            <>
              <div className={row}>
                <h2 className={layout.title}>{selected.name}</h2>
                <button
                  type="button"
                  className={button.normal}
                  onClick={() => setDialog("settings")}
                >
                  再生設定
                </button>
                <button
                  type="button"
                  className={button.danger}
                  disabled={running?.animationId === selected.id}
                  onClick={() => setDialog("delete")}
                >
                  削除
                </button>
              </div>
              <AnimationView
                key={selected.id}
                projectId={projectId}
                characterName={character.name}
                basePng={basePng}
                animation={selected}
                pending={running?.animationId === selected.id ? running.pending : []}
                canGenerate={canGenerate}
                onGenerate={(indexes, instruction) =>
                  void generate(selected, indexes, instruction)
                }
                onChangeFrame={async (index, change) =>
                  apply(await animations.updateFrame(key(selected.id), index, change))
                }
              />
            </>
          )}
        </main>
      </div>
      {dialog === "settings" && selected && (
        <AnimationSettingsDialog
          initial={selected}
          onClose={close}
          onSubmit={async (values) => {
            apply(await animations.update(key(selected.id), values))
            close()
          }}
        />
      )}
      {dialog === "delete" && selected && (
        <FormDialog
          title="アニメーションを削除"
          submitLabel="削除する"
          danger
          onClose={close}
          onSubmit={async () => {
            await animations.remove(key(selected.id))
            setChanged((previous) => ({ ...previous, [selected.id]: null }))
            clear()
            close()
          }}
        >
          <p>「{selected.name}」と、すべてのフレームを削除します。元に戻せません。</p>
        </FormDialog>
      )}
    </div>
  )
}
