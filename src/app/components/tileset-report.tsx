import type { Tileset } from "../../domain/tileset/tileset"
import type { TilesetReport } from "../../services/tileset/inspect-tileset"
import { muted, stack } from "../styles/common.css"
import { SIDE_LABELS } from "./tile-fields"
import { TilePicture } from "./tile-picture"
import * as styles from "./tile-view.css"

const MAX_ITEMS = 24

type Props = {
  tileset: Tileset
  url: string
  report: TilesetReport
  onSelect: (index: number) => void
}

export const TilesetReportView = ({ tileset, url, report, onSelect }: Props) => {
  const { seams, gapTiles } = report
  const connected = tileset.tiles.some(({ connection }) => connection !== null)
  const scale = Math.max(1, Math.round(32 / tileset.tileSize))
  return (
    <section className={stack} aria-label="境界検査">
      <h2>境界検査</h2>
      {!connected && (
        <p className={muted}>接続ルールを設定したタイルがあると、境目を自動で検査します。</p>
      )}
      {connected && seams.length === 0 && gapTiles.length === 0 && (
        <p>つながるタイルの境目に、目立つ段差はありません。</p>
      )}
      {gapTiles.length > 0 && (
        <p>
          タイル{gapTiles.join("、")}に透明な部分があります。並べると隙間が見えます。
        </p>
      )}
      {seams.length > 0 && (
        <>
          <p>
            境目が目立つ組み合わせが{seams.length}件あります。
            {seams.length > MAX_ITEMS && `差の大きい${MAX_ITEMS}件を表示しています。`}
          </p>
          <div className={styles.pairs}>
            {seams.slice(0, MAX_ITEMS).map(({ index, other, side }) => (
              <button
                key={`${index}-${other}-${side}`}
                type="button"
                className={styles.seam}
                onClick={() => onSelect(index)}
              >
                <span className={side === "right" ? styles.joined : styles.stacked}>
                  <TilePicture tileset={tileset} url={url} index={index} scale={scale} />
                  <TilePicture tileset={tileset} url={url} index={other} scale={scale} />
                </span>
                <span>
                  {index}の{SIDE_LABELS[side]}に{other}
                </span>
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  )
}
