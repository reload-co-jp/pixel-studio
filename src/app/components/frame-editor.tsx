import { useState } from "react"
import type { AnimationFrame } from "../../domain/animation/animation"
import { useSubmit } from "../hooks/use-submit"
import { button, field, input, muted, notice, row } from "../styles/common.css"
import * as styles from "./frame-list.css"
import { Thumbnail } from "./thumbnail"

type Props = {
  projectId: string
  index: number
  frame: AnimationFrame
  canGenerate: boolean
  onChange: (change: Partial<AnimationFrame>) => Promise<void>
  onGenerate: (instruction: string) => void
}

const MOVES = [
  ["左へ", -1, 0],
  ["右へ", 1, 0],
  ["上へ", 0, -1],
  ["下へ", 0, 1],
] as const

/** 選択したフレームの位置調整・画像の選択・再生成。 */
export const FrameEditor = ({
  projectId,
  index,
  frame,
  canGenerate,
  onChange,
  onGenerate,
}: Props) => {
  const [instruction, setInstruction] = useState("")
  const { busy, error, submit } = useSubmit()
  const { image, variants, offsetX, offsetY } = frame

  return (
    <section className={styles.editor} aria-label="フレームの編集">
      <h2>フレーム{index + 1}</h2>
      {image !== null && (
        <div className={row} role="group" aria-label="位置の調整">
          {MOVES.map(([label, x, y]) => (
            <button
              key={label}
              type="button"
              className={button.normal}
              disabled={busy}
              onClick={() =>
                void submit(() => onChange({ offsetX: offsetX + x, offsetY: offsetY + y }))
              }
            >
              {label}
            </button>
          ))}
          <span className={muted}>
            横{offsetX}・縦{offsetY}ドット
          </span>
        </div>
      )}
      {variants.length > 1 && (
        <div className={row} role="group" aria-label="使用する画像">
          {variants.map((path, position) => (
            <button
              key={path}
              type="button"
              className={styles.frame}
              style={{ width: "auto" }}
              aria-label={`${position + 1}回目の画像を使う`}
              aria-pressed={path === image}
              disabled={busy}
              onClick={() => void submit(() => onChange({ image: path, offsetX: 0, offsetY: 0 }))}
            >
              <Thumbnail projectId={projectId} path={path} />
            </button>
          ))}
        </div>
      )}
      <label className={field}>
        このフレームへの追加の指示（任意）
        <input
          className={input}
          value={instruction}
          maxLength={1000}
          placeholder="例：右足をもっと前に出す"
          onChange={(event) => setInstruction(event.target.value)}
        />
      </label>
      {error && (
        <p role="alert" className={notice.error}>
          {error}
        </p>
      )}
      <div className={row}>
        <button
          type="button"
          className={button.normal}
          disabled={!canGenerate}
          onClick={() => onGenerate(instruction)}
        >
          {image === null ? "このフレームを生成" : "このフレームを再生成"}
        </button>
        <span className={muted}>再生成しても、今の画像は残ります。</span>
      </div>
    </section>
  )
}
