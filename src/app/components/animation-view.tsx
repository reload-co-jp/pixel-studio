import { useState } from "react"
import { type Animation, missingFrames } from "../../domain/animation/animation"
import type { AnimationFrame } from "../../domain/animation/animation"
import { useFrameImages } from "../hooks/use-frame-images"
import { columns } from "../pages/animate-page.css"
import { button, notice, row, stack } from "../styles/common.css"
import { AnimationExportPanel } from "./animation-export"
import { AnimationPreview } from "./animation-preview"
import { FrameEditor } from "./frame-editor"
import { FrameList, WARNING_LABELS } from "./frame-list"
import { ErrorNotice } from "./notices"

type Props = {
  projectId: string
  characterName: string
  basePng: Uint8Array
  animation: Animation
  pending: readonly number[]
  canGenerate: boolean
  onGenerate: (indexes: readonly number[], instruction: string) => void
  onChangeFrame: (index: number, change: Partial<AnimationFrame>) => Promise<void>
}

/** アニメーションを切り替えるときはkeyを変え、選択と再生位置を初期状態に戻す。 */
export const AnimationView = ({
  projectId,
  characterName,
  basePng,
  animation,
  pending,
  canGenerate,
  onGenerate,
  onChangeFrame,
}: Props) => {
  const [selected, setSelected] = useState(0)
  const { data, error, reload } = useFrameImages(projectId, animation, basePng)
  const frame = animation.frames[selected]
  const missing = missingFrames(animation)
  const warned = data?.warnings.some((warnings) => warnings.length > 0)

  return (
    <>
      {error !== undefined && <ErrorNotice error={error} onRetry={reload} />}
      {missing.length > 0 && pending.length === 0 && (
        <div className={`${notice.error} ${row}`}>
          <span>未生成のフレームが{missing.length}枚あります。</span>
          <button
            type="button"
            className={button.normal}
            disabled={!canGenerate}
            onClick={() => onGenerate(missing, "")}
          >
            未生成のフレームを生成
          </button>
        </div>
      )}
      <div className={columns}>
        {data && <AnimationPreview animation={animation} frames={data} />}
        {frame && (
          <FrameEditor
            key={selected}
            projectId={projectId}
            index={selected}
            frame={frame}
            canGenerate={canGenerate}
            onChange={(change) => onChangeFrame(selected, change)}
            onGenerate={(instruction) => onGenerate([selected], instruction)}
          />
        )}
      </div>
      <section className={stack} aria-label="フレーム一覧">
        <h2>フレーム</h2>
        {warned && (
          <p>
            「{WARNING_LABELS.scale}
            」などの表示は、基準画像との差が大きいフレームです。意図した動きでなければ、再生成してください。
          </p>
        )}
        <FrameList
          projectId={projectId}
          animation={animation}
          warnings={data?.warnings ?? []}
          pending={pending}
          selected={selected}
          onSelect={setSelected}
        />
      </section>
      {data && (
        <AnimationExportPanel
          projectId={projectId}
          characterName={characterName}
          animation={animation}
          frames={data}
        />
      )}
    </>
  )
}
