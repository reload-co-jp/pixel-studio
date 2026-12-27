import { useEffect, useRef, useState } from "react"
import type { Animation } from "../../domain/animation/animation"
import { toFileName } from "../../infrastructure/export/exporter"
import type { AnimationExport } from "../../services/animation/export-animation"
import type { ExportedFile } from "../../services/exported-file"
import type { LoadedFrames } from "../hooks/use-frame-images"
import { useRuntime } from "../hooks/use-runtime"
import { useSubmit } from "../hooks/use-submit"
import { button, field, input, muted, notice, row, stack } from "../styles/common.css"
import { NumberField } from "./number-field"

const SCALES = [1, 2, 4, 8]

type Props = {
  projectId: string
  characterName: string
  animation: Animation
  frames: LoadedFrames
}

export const AnimationExportPanel = ({ projectId, characterName, animation, frames }: Props) => {
  const { images, exporter } = useRuntime()
  const [scale, setScale] = useState(4)
  const [columns, setColumns] = useState(animation.frames.length)
  const [message, setMessage] = useState<string>()
  const { busy, error, submit } = useSubmit()
  const controller = useRef<AbortController>(undefined)
  useEffect(() => () => controller.current?.abort(), [])

  const sources = frames.sources.filter((source) => source !== null)
  const complete = sources.length === animation.frames.length

  const run = (
    build: (input: AnimationExport, signal: AbortSignal) => Promise<ExportedFile[]>,
  ): void => {
    setMessage(undefined)
    const { signal } = (controller.current = new AbortController())
    void submit(async () => {
      const { name, fps, loop, id } = animation
      const fileName = toFileName(`${characterName}-${name}`)
      const files = await build({ name, fileName, fps, loop, frames: sources }, signal)
      setMessage(await exporter.save(projectId, id, files))
    })
  }

  return (
    <section className={stack} aria-label="書き出し">
      <h2>書き出し</h2>
      {!complete && <p className={muted}>すべてのフレームを生成すると書き出せます。</p>}
      <div className={row}>
        <label className={field}>
          GIFの拡大率
          <select
            className={input}
            value={scale}
            onChange={(event) => setScale(Number(event.target.value))}
          >
            {SCALES.map((value) => (
              <option key={value} value={value}>
                {value}倍
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className={button.normal}
          disabled={busy || !complete}
          onClick={() => run((data, signal) => images.exportGif(data, scale, signal))}
        >
          GIFを書き出す
        </button>
      </div>
      <div className={row}>
        <NumberField
          label="シートの列数"
          value={columns}
          min={1}
          max={animation.frames.length}
          onChange={setColumns}
        />
        <button
          type="button"
          className={button.normal}
          disabled={busy || !complete || !Number.isInteger(columns) || columns < 1}
          onClick={() => run((data, signal) => images.exportSpriteSheet(data, columns, signal))}
        >
          スプライトシート（PNG・JSON）を書き出す
        </button>
      </div>
      {busy && <p role="status">書き出し中…</p>}
      {message && <p role="status">{message}</p>}
      {error && (
        <p role="alert" className={notice.error}>
          {error}
        </p>
      )}
    </section>
  )
}
