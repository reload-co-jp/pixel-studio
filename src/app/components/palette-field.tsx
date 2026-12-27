import { parsePalette } from "../../domain/project/palette"
import { field, input, muted, row } from "../styles/common.css"
import * as styles from "./palette-field.css"

const tryParse = (text: string): string[] => {
  try {
    return parsePalette(text)
  } catch {
    return [] // 入力途中。誤りは送信時に知らせる。
  }
}

export const PaletteField = ({
  value,
  onChange,
}: {
  value: string
  onChange: (value: string) => void
}) => (
  <div className={field}>
    <label className={field}>
      カラーパレット（任意）
      <textarea
        className={input}
        rows={2}
        value={value}
        placeholder="#1d2130 #5eead4 #f59e6b"
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
    <div className={row} aria-hidden="true">
      {tryParse(value).map((color) => (
        <span key={color} className={styles.swatch} style={{ backgroundColor: color }} />
      ))}
    </div>
    <p className={muted}>#rrggbbを空白で区切って入力</p>
  </div>
)
