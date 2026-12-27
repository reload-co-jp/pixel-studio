import { useState } from "react"
import {
  canConnect,
  defaultConnection,
  SIDES,
  type Tile,
  type Tileset,
} from "../../domain/tileset/tileset"
import { seamsOfSide, type TilesetReport } from "../../services/tileset/inspect-tileset"
import { useSubmit } from "../hooks/use-submit"
import { button, field, input, muted, notice, row, stack } from "../styles/common.css"
import * as frameStyles from "./frame-list.css"
import { Thumbnail } from "./thumbnail"
import { isValidRule, SIDE_LABELS, TileFields, type TileRule } from "./tile-fields"
import { TilePicture } from "./tile-picture"
import * as styles from "./tile-view.css"

const REPEAT = [0, 1, 2]
const MAX_NEIGHBORS = 12

type Props = {
  projectId: string
  tileset: Tileset
  url: string
  index: number
  report: TilesetReport
  canGenerate: boolean
  onSelect: (index: number) => void
  onSaveRule: (rule: TileRule) => Promise<void>
  onSelectImage: (path: string) => Promise<void>
  onGenerate: (tile: Tile, instruction: string) => void
}

/** 選択したタイルの接続ルール・つながり方・再生成。タイルを切り替えるときはkeyを変える。 */
export const TileEditor = ({
  projectId,
  tileset,
  url,
  index,
  report,
  canGenerate,
  onSelect,
  onSaveRule,
  onSelectImage,
  onGenerate,
}: Props) => {
  const tile = tileset.tiles.find((value) => value.index === index)
  const empty = report.emptyTiles.includes(index)
  const [rule, setRule] = useState<TileRule>(
    tile ?? { category: "ground", connection: defaultConnection("ground") },
  )
  const [prompt, setPrompt] = useState(tile?.prompt ?? "")
  const [instruction, setInstruction] = useState("")
  const { busy, error, submit } = useSubmit()
  const scale = Math.max(1, Math.round(48 / tileset.tileSize))
  const repeats = tile && canConnect(tile, "right", tile) && canConnect(tile, "bottom", tile)

  return (
    <section className={frameStyles.editor} aria-label="タイルの編集">
      <h2>
        タイル{index}
        {empty && "（空き）"}
      </h2>
      {!empty && repeats && (
        <div className={field}>
          <p>並べたときの見え方</p>
          <div role="img" aria-label="3×3に並べたプレビュー">
            {REPEAT.map((y) => (
              <div key={y} className={styles.joined}>
                {REPEAT.map((x) => (
                  <TilePicture key={x} tileset={tileset} url={url} index={index} scale={scale} />
                ))}
              </div>
            ))}
          </div>
        </div>
      )}
      {!empty && tile?.connection && (
        <div className={stack} role="group" aria-label="つながるタイル">
          {SIDES.map((side) => {
            const neighbors = tileset.tiles.filter(
              (other) => canConnect(tile, side, other) && !report.emptyTiles.includes(other.index),
            )
            const problems = seamsOfSide(report.seams, index, side)
            return (
              <div key={side} className={styles.neighbors}>
                <span>
                  {SIDE_LABELS[side]}
                  {problems.length > 0 && (
                    <span className={frameStyles.warning}> 境目{problems.length}件</span>
                  )}
                </span>
                <div className={row}>
                  {neighbors.slice(0, MAX_NEIGHBORS).map((other) => (
                    <button
                      key={other.index}
                      type="button"
                      className={styles.seam}
                      aria-label={`${SIDE_LABELS[side]}につながるタイル${other.index}を選択`}
                      onClick={() => onSelect(other.index)}
                    >
                      <TilePicture tileset={tileset} url={url} index={other.index} scale={1} />
                    </button>
                  ))}
                  {neighbors.length > MAX_NEIGHBORS && (
                    <span className={muted}>ほか{neighbors.length - MAX_NEIGHBORS}枚</span>
                  )}
                  {neighbors.length === 0 && <span className={muted}>なし</span>}
                </div>
              </div>
            )
          })}
        </div>
      )}
      {tile && tile.variants.length > 1 && (
        <div className={row} role="group" aria-label="使用する画像">
          {tile.variants.map((path, position) => (
            <button
              key={path}
              type="button"
              className={frameStyles.frame}
              style={{ width: "auto" }}
              aria-label={`${position + 1}番目の画像を使う`}
              aria-pressed={path === tile.image}
              disabled={busy}
              onClick={() => void submit(() => onSelectImage(path))}
            >
              <Thumbnail projectId={projectId} path={path} />
            </button>
          ))}
        </div>
      )}
      <TileFields rule={rule} onChange={setRule} />
      {!empty && (
        <div>
          <button
            type="button"
            className={button.normal}
            disabled={busy || !isValidRule(rule)}
            onClick={() => void submit(() => onSaveRule(rule))}
          >
            接続ルールを保存
          </button>
        </div>
      )}
      <label className={field}>
        プロンプト（任意）
        <textarea
          className={input}
          rows={2}
          maxLength={4000}
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
        />
      </label>
      {!empty && (
        <label className={field}>
          再生成での追加の指示（任意）
          <input
            className={input}
            value={instruction}
            maxLength={1000}
            placeholder="例：左右の端の模様をつなげる"
            onChange={(event) => setInstruction(event.target.value)}
          />
        </label>
      )}
      {error && (
        <p role="alert" className={notice.error}>
          {error}
        </p>
      )}
      <div className={row}>
        <button
          type="button"
          className={button.normal}
          disabled={!canGenerate || !isValidRule(rule)}
          onClick={() =>
            onGenerate(
              { index, image: null, variants: [], ...tile, ...rule, prompt },
              instruction,
            )
          }
        >
          {empty ? "このマスに生成" : "このタイルを再生成"}
        </button>
        {!empty && <span className={muted}>今の画像は残ります。</span>}
      </div>
    </section>
  )
}
