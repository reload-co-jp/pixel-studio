import type { CSSProperties } from "react"
import { type Tileset, tilesetGrid } from "../../domain/tileset/tileset"
import { checkerboard } from "../styles/common.css"
import * as styles from "./tile-grid.css"

const MIN_CELL = 48

type Props = {
  tileset: Tileset
  url: string | undefined
  selected: number
  /** 境界などに問題のあるマスの番号。 */
  problems: ReadonlySet<number>
  pending: readonly number[]
  onSelect: (index: number) => void
}

/** 大きなアトラスでも軽く表示できるよう、マスごとの要素を作らず1枚の画像の上で選択する。 */
export const TileGrid = ({ tileset, url, selected, problems, pending, onSelect }: Props) => {
  const { columns, rows } = tilesetGrid(tileset)
  const cell = tileset.tileSize * Math.max(1, Math.ceil(MIN_CELL / tileset.tileSize))
  const position = (index: number): CSSProperties => ({
    left: (index % columns) * cell,
    top: Math.floor(index / columns) * cell,
    width: cell,
    height: cell,
  })
  const moves: Record<string, number> = {
    ArrowLeft: selected % columns > 0 ? -1 : 0,
    ArrowRight: selected % columns < columns - 1 ? 1 : 0,
    ArrowUp: -columns,
    ArrowDown: columns,
  }

  return (
    <div className={styles.viewport}>
      <div
        className={`${styles.grid} ${checkerboard}`}
        style={{ width: columns * cell, height: rows * cell }}
        role="application"
        aria-label={`タイル一覧。矢印キーで選択。${selected}番を選択中`}
        tabIndex={0}
        onKeyDown={(event) => {
          const move = moves[event.key]
          if (move === undefined) return
          event.preventDefault()
          const next = selected + move
          if (next >= 0 && next < columns * rows) onSelect(next)
        }}
        onClick={(event) => {
          const area = event.currentTarget.getBoundingClientRect()
          const x = Math.min(columns - 1, Math.floor((event.clientX - area.left) / cell))
          const y = Math.min(rows - 1, Math.floor((event.clientY - area.top) / cell))
          onSelect(Math.max(0, y) * columns + Math.max(0, x))
        }}
      >
        {url && <img className={styles.image} src={url} alt="" />}
        <div className={styles.lines} style={{ backgroundSize: `${cell}px ${cell}px` }} />
        {[...problems].map((index) => (
          <div key={index} className={styles.problem} style={position(index)} />
        ))}
        {pending.map((index) => (
          <div key={index} className={styles.pending} style={position(index)}>
            生成中
          </div>
        ))}
        <div className={styles.selected} style={position(selected)} />
      </div>
    </div>
  )
}
