import { field, input } from "../styles/common.css"

/** 入力途中の空欄は、NaNとして伝える。 */
export const NumberField = ({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  onChange: (value: number) => void
}) => (
  <label className={field}>
    {label}
    <input
      className={input}
      type="number"
      min={min}
      max={max}
      value={Number.isNaN(value) ? "" : value}
      onChange={(event) => onChange(event.target.valueAsNumber)}
    />
  </label>
)
