import { useEffect, useRef, useState } from "react"
import type { Asset, Size } from "../../domain/asset/asset"
import { useImageUrl } from "../hooks/use-image-url"
import { button, checkerboard, notice, numeric, row } from "../styles/common.css"
import * as styles from "./pixel-preview.css"
import { fitZoom, MIN_GRID_ZOOM, stepZoom } from "./zoom"

const PADDING = 32

/** 素材を切り替えるときはkeyを変え、倍率を初期状態に戻す。 */
export const PixelPreview = ({ projectId, asset }: { projectId: string; asset: Asset }) => {
  const { url, error } = useImageUrl(projectId, asset.image)
  const [broken, setBroken] = useState(false)
  const [showGrid, setShowGrid] = useState(false)
  const [manualZoom, setManualZoom] = useState<number>()
  const [area, setArea] = useState<Size>()
  const viewport = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const element = viewport.current
    if (!element) return
    // スクロールバーの有無で倍率が往復しないよう、内側ではなく外寸を使う。
    const observer = new ResizeObserver(() =>
      setArea({
        width: Math.max(1, element.offsetWidth - PADDING),
        height: Math.max(1, element.offsetHeight - PADDING),
      }),
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const { width, height } = asset.size
  const zoom = manualZoom ?? (area ? fitZoom(asset.size, area) : 1)
  const smaller = stepZoom(zoom, -1)
  const larger = stepZoom(zoom, 1)
  const gridAvailable = zoom >= MIN_GRID_ZOOM
  const message = error ?? (broken ? "画像を表示できません。ファイルが壊れています。" : undefined)

  return (
    <section className={styles.root} aria-label="画像プレビュー">
      <div className={styles.toolbar}>
        <button
          type="button"
          className={button.normal}
          aria-label="縮小"
          disabled={smaller === undefined}
          onClick={() => setManualZoom(smaller)}
        >
          −
        </button>
        <output className={`${styles.zoomValue} ${numeric}`} aria-label="表示倍率">
          {zoom * 100}%
        </output>
        <button
          type="button"
          className={button.normal}
          aria-label="拡大"
          disabled={larger === undefined}
          onClick={() => setManualZoom(larger)}
        >
          ＋
        </button>
        <button type="button" className={button.normal} onClick={() => setManualZoom(undefined)}>
          全体表示
        </button>
        <label className={row}>
          <input
            type="checkbox"
            checked={showGrid && gridAvailable}
            disabled={!gridAvailable}
            onChange={(event) => setShowGrid(event.target.checked)}
          />
          ピクセルグリッド{!gridAvailable && `（${MIN_GRID_ZOOM * 100}%以上で表示）`}
        </label>
      </div>
      <div ref={viewport} className={styles.viewport}>
        {message ? (
          <p role="alert" className={notice.error}>
            {message}
          </p>
        ) : (
          url && (
            <div
              className={`${styles.canvas} ${checkerboard}`}
              style={{ width: width * zoom, height: height * zoom }}
            >
              <img
                className={styles.image}
                src={url}
                alt={asset.name}
                onError={() => setBroken(true)}
              />
              {showGrid && gridAvailable && (
                <div
                  className={styles.grid}
                  style={{ backgroundSize: `${zoom}px ${zoom}px` }}
                  data-testid="pixel-grid"
                />
              )}
            </div>
          )
        )}
      </div>
    </section>
  )
}
