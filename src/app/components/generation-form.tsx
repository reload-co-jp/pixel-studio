import { useState } from "react"
import type { Size } from "../../domain/asset/asset"
import type { GenerationKind, ReferenceImage } from "../../domain/generation/generation"
import { formatPalette, parsePalette } from "../../domain/project/palette"
import {
  GENERATION_KINDS,
  MAX_CANDIDATES,
  MAX_PROMPT_LENGTH,
} from "../../schemas/generation"
import { useSubmit } from "../hooks/use-submit"
import { ASSET_KIND_LABELS } from "../labels"
import { button, field, input, muted, notice, row } from "../styles/common.css"
import * as styles from "./generation-form.css"
import { PaletteField } from "./palette-field"
import { ReferenceField } from "./reference-field"
import { isValidTargetSize, SizeFields } from "./size-fields"

export type GenerationDraft = {
  kind: GenerationKind
  prompt: string
  targetSize: Size
  transparent: boolean
  palette: string[]
  count: number
  /** 編集元。指定すると、この画像をもとにした編集になる。 */
  source: { assetId: string; image: ReferenceImage } | null
  references: ReferenceImage[]
}

type Props = {
  initial: GenerationDraft
  supportsTransparency: boolean
  disabled: boolean
  onSubmit: (draft: GenerationDraft) => void
}

export const GenerationForm = ({ initial, supportsTransparency, disabled, onSubmit }: Props) => {
  const [draft, setDraft] = useState(initial)
  const [palette, setPalette] = useState(formatPalette(initial.palette))
  const { busy, error, submit } = useSubmit()
  const change = (values: Partial<GenerationDraft>): void =>
    setDraft((previous) => ({ ...previous, ...values }))
  const { kind, prompt, targetSize, transparent, count, source, references } = draft

  return (
    <form
      className={styles.form}
      onSubmit={(event) => {
        event.preventDefault()
        void submit(async () =>
          onSubmit({
            ...draft,
            palette: parsePalette(palette),
            transparent: transparent && supportsTransparency,
          }),
        )
      }}
    >
      <label className={field}>
        カテゴリ
        <select
          className={input}
          value={kind}
          onChange={(event) => {
            const next = GENERATION_KINDS.find((value) => value === event.target.value)
            if (next) change({ kind: next, transparent: next !== "background" })
          }}
        >
          {GENERATION_KINDS.map((value) => (
            <option key={value} value={value}>
              {ASSET_KIND_LABELS[value]}
            </option>
          ))}
        </select>
      </label>
      <label className={field}>
        {source ? "変更内容" : "プロンプト"}
        <textarea
          className={input}
          rows={5}
          required
          maxLength={MAX_PROMPT_LENGTH}
          value={prompt}
          placeholder={source ? "例：マントを赤にして、剣を持たせる" : "例：青いマントを着た若い剣士"}
          onChange={(event) => change({ prompt: event.target.value })}
        />
      </label>
      <ReferenceField
        source={source?.image}
        references={references}
        onChange={(next) => change({ references: next })}
        onRemoveSource={() => change({ source: null })}
      />
      <SizeFields size={targetSize} onChange={(size) => change({ targetSize: size })} />
      <p className={muted}>
        生成画像は高解像度です。「整形して保存」で、このドット数に縮小します。
      </p>
      <label className={row}>
        <input
          type="checkbox"
          checked={transparent && supportsTransparency}
          disabled={!supportsTransparency}
          onChange={(event) => change({ transparent: event.target.checked })}
        />
        背景を透過{!supportsTransparency && "（選択中のモデルは非対応）"}
      </label>
      <PaletteField value={palette} onChange={setPalette} />
      <label className={field}>
        候補の枚数（1枚ごとに無料枠か料金を消費）
        <select
          className={input}
          value={count}
          onChange={(event) => change({ count: Number(event.target.value) })}
        >
          {Array.from({ length: MAX_CANDIDATES }, (_, index) => index + 1).map((value) => (
            <option key={value} value={value}>
              {value}枚
            </option>
          ))}
        </select>
      </label>
      {error && (
        <p role="alert" className={notice.error}>
          {error}
        </p>
      )}
      <button
        type="submit"
        className={button.primary}
        disabled={disabled || busy || prompt.trim() === "" || !isValidTargetSize(targetSize)}
      >
        生成
      </button>
    </form>
  )
}
