import { parsePalette } from "../../domain/project/palette"
import type { Alignment } from "../../services/image/position"
import type { ProcessOptions } from "../../services/image/process-image"
import type { ResizeFit, ResizeMethod } from "../../services/image/resize"
import { field, input, muted, row } from "../styles/common.css"
import * as styles from "./generation-form.css"
import { PaletteField } from "./palette-field"
import { isValidTargetSize, SizeFields } from "./size-fields"

type ColorMode = ProcessOptions["colors"]["mode"]

/** 入力途中の値も保持するため、処理の条件とは別に持つ。 */
export type ProcessDraft = Omit<ProcessOptions, "colors" | "backgroundTolerance"> & {
  removesBackground: boolean
  tolerance: number
  colorMode: ColorMode
  maximumColors: number
  palette: string
}

/** 入力が正しくない間はundefinedを返す。 */
export const toProcessOptions = (draft: ProcessDraft): ProcessOptions | undefined => {
  const { size, fit, method, alignment, offsetX, offsetY, colorMode, maximumColors } = draft
  if (!isValidTargetSize(size) || !Number.isInteger(offsetX) || !Number.isInteger(offsetY)) return
  let colors: ProcessOptions["colors"] = { mode: "keep" }
  if (colorMode === "limit") {
    if (!Number.isInteger(maximumColors) || maximumColors < 2 || maximumColors > 256) return
    colors = { mode: "limit", maximum: maximumColors }
  }
  if (colorMode === "palette") {
    try {
      colors = { mode: "palette", palette: parsePalette(draft.palette) }
    } catch {
      return
    }
    if (colors.palette.length === 0) return
  }
  const backgroundTolerance = draft.removesBackground ? draft.tolerance : null
  return { size, fit, method, alignment, offsetX, offsetY, backgroundTolerance, colors }
}

const Select = <T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: readonly (readonly [T, string])[]
  onChange: (value: T) => void
}) => (
  <label className={field}>
    {label}
    <select
      className={input}
      value={value}
      onChange={(event) => {
        const next = options.find(([key]) => key === event.target.value)
        if (next) onChange(next[0])
      }}
    >
      {options.map(([key, text]) => (
        <option key={key} value={key}>
          {text}
        </option>
      ))}
    </select>
  </label>
)

const NumberField = ({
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

const METHODS = [
  ["dominant", "多い色を採用（AI画像向け）"],
  ["nearest", "最近傍補間"],
] as const satisfies readonly (readonly [ResizeMethod, string])[]
const FITS = [
  ["contain", "全体を収める"],
  ["cover", "隙間なく埋める"],
] as const satisfies readonly (readonly [ResizeFit, string])[]
const COLOR_MODES = [
  ["keep", "変更しない"],
  ["limit", "色数を減らす"],
  ["palette", "パレットに合わせる"],
] as const satisfies readonly (readonly [ColorMode, string])[]
const ALIGNMENTS = [
  ["none", "動かさない"],
  ["center", "中央に揃える"],
  ["bottom", "下端の中央に揃える"],
] as const satisfies readonly (readonly [Alignment, string])[]

export const ProcessForm = ({
  draft,
  onChange,
}: {
  draft: ProcessDraft
  onChange: (values: Partial<ProcessDraft>) => void
}) => (
  <form className={styles.form} onSubmit={(event) => event.preventDefault()}>
    <SizeFields size={draft.size} onChange={(size) => onChange({ size })} />
    <Select
      label="縮小方法"
      value={draft.method}
      options={METHODS}
      onChange={(method) => onChange({ method })}
    />
    <Select
      label="縦横比が違うとき"
      value={draft.fit}
      options={FITS}
      onChange={(fit) => onChange({ fit })}
    />
    <label className={row}>
      <input
        type="checkbox"
        checked={draft.removesBackground}
        onChange={(event) => onChange({ removesBackground: event.target.checked })}
      />
      単色の背景を透過
    </label>
    {draft.removesBackground && (
      <label className={field}>
        背景とみなす色の幅：{draft.tolerance}
        <input
          type="range"
          min={0}
          max={128}
          value={draft.tolerance}
          onChange={(event) => onChange({ tolerance: event.target.valueAsNumber })}
        />
      </label>
    )}
    <Select
      label="色"
      value={draft.colorMode}
      options={COLOR_MODES}
      onChange={(colorMode) => onChange({ colorMode })}
    />
    {draft.colorMode === "limit" && (
      <NumberField
        label="最大の色数（2〜256）"
        value={draft.maximumColors}
        min={2}
        max={256}
        onChange={(maximumColors) => onChange({ maximumColors })}
      />
    )}
    {draft.colorMode === "palette" && (
      <PaletteField value={draft.palette} onChange={(palette) => onChange({ palette })} />
    )}
    <Select
      label="位置"
      value={draft.alignment}
      options={ALIGNMENTS}
      onChange={(alignment) => onChange({ alignment })}
    />
    <NumberField
      label="横にずらす（右が正）"
      value={draft.offsetX}
      min={-512}
      max={512}
      onChange={(offsetX) => onChange({ offsetX })}
    />
    <NumberField
      label="縦にずらす（下が正）"
      value={draft.offsetY}
      min={-512}
      max={512}
      onChange={(offsetY) => onChange({ offsetY })}
    />
    <p className={muted}>半透明のピクセルは、透明か不透明のどちらかに揃えます。</p>
  </form>
)
