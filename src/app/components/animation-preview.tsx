import { useEffect, useRef, useState } from "react"
import type { Animation } from "../../domain/animation/animation"
import type { LoadedFrames } from "../hooks/use-frame-images"
import { button, checkerboard, muted, numeric, row, stack } from "../styles/common.css"
import * as styles from "./animation-preview.css"
import { fitZoom } from "./zoom"

const AREA = { width: 320, height: 320 }

type Props = { animation: Animation; frames: LoadedFrames }

/** 画像のあるフレームだけを再生する。 */
export const AnimationPreview = ({ animation, frames }: Props) => {
  const { canvas: size, fps, loop } = animation
  const canvas = useRef<HTMLCanvasElement>(null)
  const [playing, setPlaying] = useState(
    () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  )
  const [position, setPosition] = useState(0)
  const playable = frames.bitmaps.flatMap((bitmap, index) => {
    const source = frames.sources[index]
    return bitmap && source ? [{ bitmap, source, index }] : []
  })
  const count = playable.length
  const current = playable[Math.min(position, count - 1)]
  const atEnd = !loop && position >= count - 1

  useEffect(() => {
    if (!playing || atEnd || count < 2) return
    const timer = setTimeout(() => setPosition((value) => (value + 1) % count), 1000 / fps)
    return () => clearTimeout(timer)
  }, [playing, atEnd, count, fps, position])

  useEffect(() => {
    const context = canvas.current?.getContext("2d")
    if (!context) return
    context.clearRect(0, 0, size.width, size.height)
    if (current) {
      context.drawImage(current.bitmap, current.source.offsetX, current.source.offsetY)
    }
  }, [current, size])

  const active = playing && !atEnd
  const zoom = fitZoom(size, AREA)
  return (
    <section className={stack} aria-label="アニメーションプレビュー">
      <div className={styles.stage}>
        <canvas
          ref={canvas}
          className={`${styles.canvas} ${checkerboard}`}
          width={size.width}
          height={size.height}
          style={{ width: size.width * zoom, height: size.height * zoom }}
          role="img"
          aria-label={`${animation.name}の再生`}
        />
      </div>
      <div className={row}>
        <button
          type="button"
          className={button.normal}
          disabled={count < 2}
          onClick={() => {
            if (!active && atEnd) setPosition(0)
            setPlaying(!active)
          }}
        >
          {active ? "停止" : "再生"}
        </button>
        <button
          type="button"
          className={button.normal}
          disabled={count < 2}
          onClick={() => {
            setPlaying(false)
            setPosition((value) => (value + 1) % count)
          }}
        >
          次のフレーム
        </button>
        <span className={numeric}>
          {current ? current.index + 1 : 0}/{animation.frames.length}
        </span>
        <span className={muted}>
          {fps}fps・{loop ? "ループ" : "1回再生"}
        </span>
      </div>
    </section>
  )
}
