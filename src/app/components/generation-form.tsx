import { useState } from "react"
import type { Size } from "../../domain/asset/asset"
import type { GenerationKind, ReferenceImage } from "../../domain/generation/generation"
import { formatPalette, parsePalette } from "../../domain/project/palette"
import {
  GENERATION_KINDS,
  MAX_CANDIDATES,
  MAX_PROMPT_LENGTH,
  MAX_REFERENCES,
} from "../../schemas/generation"
import { useObjectUrl } from "../hooks/use-object-url"
import { useSubmit } from "../hooks/use-submit"
import { ASSET_KIND_LABELS } from "../labels"
import { readReference } from "../read-reference"
import { button, checkerboard, field, input, muted, notice, row } from "../styles/common.css"
import * as styles from "./generation-form.css"
import { PaletteField } from "./palette-field"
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

const ReferencePreview = ({
  image,
  label,
  onRemove,
}: {
  image: ReferenceImage
  label: string
  onRemove: () => void
}) => (
  <div className={styles.reference}>
    <img className={`${styles.image} ${checkerboard}`} src={useObjectUrl(image)} alt={label} />
    <button
      type="button"
      className={styles.removeButton}
      aria-label={`${label}を外す`}
      onClick={onRemove}
    >
      外す
    </button>
  </div>
)

export const GenerationForm = ({ initial, supportsTransparency, disabled, onSubmit }: Props) => {
  const [draft, setDraft] = useState(initial)
  const [palette, setPalette] = useState(formatPalette(initial.palette))
  const { busy, error, submit } = useSubmit()
  const change = (values: Partial<GenerationDraft>): void =>
    setDraft((previous) => ({ ...previous, ...values }))
  const { kind, prompt, targetSize, transparent, count, source, references } = draft
  const room = MAX_REFERENCES - references.length - (source ? 1 : 0)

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
      <div className={field}>
        <label className={field}>
          参考画像（編集元を含めて{MAX_REFERENCES}枚まで）
          <input
            className={input}
            type="file"
            multiple
            accept="image/png,image/jpeg,image/webp"
            disabled={busy || room === 0}
            onChange={(event) => {
              const element = event.target
              const files = [...(element.files ?? [])].slice(0, room)
              void submit(async () => {
                const added = await Promise.all(files.map(readReference))
                setDraft((previous) => ({
                  ...previous,
                  references: [...previous.references, ...added],
                }))
              }).finally(() => {
                element.value = "" // 同じファイルを選び直せるようにする
              })
            }}
          />
        </label>
        <div className={styles.references}>
          {source && (
            <ReferencePreview
              image={source.image}
              label="編集元"
              onRemove={() => change({ source: null })}
            />
          )}
          {references.map((image, index) => (
            <ReferencePreview
              key={index}
              image={image}
              label={`参考画像${index + 1}`}
              onRemove={() => change({ references: references.filter((value) => value !== image) })}
            />
          ))}
        </div>
      </div>
      <SizeFields size={targetSize} onChange={(size) => change({ targetSize: size })} />
      <p className={muted}>
        このドット数に見えるよう描かせます。画像は高解像度のまま保存し、縮小はしません。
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
        候補の枚数（1枚ごとに料金が発生）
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
