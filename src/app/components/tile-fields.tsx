import {
  defaultConnection,
  type Side,
  SIDES,
  type TileCategory,
  type TileConnection,
} from "../../domain/tileset/tileset"
import { TILE_CATEGORIES } from "../../schemas/tileset"
import { TILE_CATEGORY_LABELS } from "../labels"
import { field, input, muted, row } from "../styles/common.css"
import { pair } from "./size-fields.css"

export const SIDE_LABELS: Record<Side, string> = {
  top: "上",
  right: "右",
  bottom: "下",
  left: "左",
}

export type TileRule = { category: TileCategory; connection: TileConnection | null }

/** 地形名の空欄は保存できない。 */
export const isValidRule = ({ connection }: TileRule): boolean =>
  connection === null || SIDES.every((side) => connection[side].trim() !== "")

/** カテゴリと接続ルールの入力欄。 */
export const TileFields = ({
  rule,
  onChange,
}: {
  rule: TileRule
  onChange: (rule: TileRule) => void
}) => {
  const { category, connection } = rule
  return (
    <>
      <label className={field}>
        カテゴリ
        <select
          className={input}
          value={category}
          onChange={(event) => {
            const next = TILE_CATEGORIES.find((value) => value === event.target.value)
            if (next) onChange({ category: next, connection: defaultConnection(next) })
          }}
        >
          {TILE_CATEGORIES.map((value) => (
            <option key={value} value={value}>
              {TILE_CATEGORY_LABELS[value]}
            </option>
          ))}
        </select>
      </label>
      <label className={row}>
        <input
          type="checkbox"
          checked={connection !== null}
          onChange={(event) =>
            onChange({
              category,
              connection: event.target.checked
                ? (defaultConnection(category) ?? defaultConnection("ground"))
                : null,
            })
          }
        />
        隣のタイルとつなぐ
      </label>
      {connection && (
        <div role="group" aria-label="接続ルール" className={field}>
          <div className={pair}>
            {SIDES.map((side) => (
              <label key={side} className={field}>
                {SIDE_LABELS[side]}の地形
                <input
                  className={input}
                  value={connection[side]}
                  maxLength={100}
                  required
                  onChange={(event) =>
                    onChange({ category, connection: { ...connection, [side]: event.target.value } })
                  }
                />
              </label>
            ))}
          </div>
          <p className={muted}>同じ地形名の辺どうしがつながります。</p>
        </div>
      )}
    </>
  )
}
