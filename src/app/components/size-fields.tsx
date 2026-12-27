import type { Size } from "../../domain/asset/asset"
import { field, input } from "../styles/common.css"
import * as styles from "./size-fields.css"

export const MIN_TARGET_SIDE = 8
export const MAX_TARGET_SIDE = 512

/** 入力途中の空欄はNaNになる。 */
export const isValidTargetSize = ({ width, height }: Size): boolean =>
  [width, height].every(
    (side) => Number.isInteger(side) && side >= MIN_TARGET_SIDE && side <= MAX_TARGET_SIDE,
  )

export const SizeFields = ({ size, onChange }: { size: Size; onChange: (size: Size) => void }) => (
  <div className={styles.pair}>
    {(["width", "height"] as const).map((side) => (
      <label key={side} className={field}>
        {side === "width" ? "幅（ドット）" : "高さ（ドット）"}
        <input
          className={input}
          type="number"
          min={MIN_TARGET_SIDE}
          max={MAX_TARGET_SIDE}
          required
          value={Number.isNaN(size[side]) ? "" : size[side]}
          onChange={(event) => onChange({ ...size, [side]: event.target.valueAsNumber })}
        />
      </label>
    ))}
  </div>
)
