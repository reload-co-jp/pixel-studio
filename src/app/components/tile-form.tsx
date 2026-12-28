import { useState } from "react"
import type { ReferenceImage } from "../../domain/generation/generation"
import { formatPalette, parsePalette } from "../../domain/project/palette"
import { defaultConnection, type TileInfo } from "../../domain/tileset/tileset"
import { MAX_PROMPT_LENGTH } from "../../schemas/generation"
import { useSubmit } from "../hooks/use-submit"
import { button, field, input, muted, notice } from "../styles/common.css"
import * as styles from "./generation-form.css"
import { PaletteField } from "./palette-field"
import { ReferenceField } from "./reference-field"
import { isValidRule, TileFields, type TileRule } from "./tile-fields"

const MAX_COUNT = 8

export type TileDraft = {
  info: TileInfo
  count: number
  palette: string[]
  references: ReferenceImage[]
}

type Props = {
  initialPalette: string[]
  /** 空いているマスの数。 */
  room: number
  disabled: boolean
  onSubmit: (draft: TileDraft) => void
}

/** 空いているマスに、新しいタイルを生成する。 */
export const TileForm = ({ initialPalette, room, disabled, onSubmit }: Props) => {
  const [rule, setRule] = useState<TileRule>({
    category: "grass",
    connection: defaultConnection("grass"),
  })
  const [prompt, setPrompt] = useState("")
  const [count, setCount] = useState(1)
  const [palette, setPalette] = useState(formatPalette(initialPalette))
  const [references, setReferences] = useState<ReferenceImage[]>([])
  const { error, submit } = useSubmit()
  const maximum = Math.min(MAX_COUNT, room)

  return (
    <form
      className={styles.form}
      aria-label="新しいタイル"
      onSubmit={(event) => {
        event.preventDefault()
        void submit(async () =>
          onSubmit({
            info: { ...rule, prompt },
            count: Math.min(count, maximum),
            palette: parsePalette(palette),
            references,
          }),
        )
      }}
    >
      <h2>新しいタイル</h2>
      <TileFields rule={rule} onChange={setRule} />
      <label className={field}>
        プロンプト（任意）
        <textarea
          className={input}
          rows={3}
          maxLength={MAX_PROMPT_LENGTH}
          value={prompt}
          placeholder="例：小さな白い花が少し咲いた草原"
          onChange={(event) => setPrompt(event.target.value)}
        />
      </label>
      <ReferenceField references={references} onChange={setReferences} />
      <PaletteField value={palette} onChange={setPalette} />
      <label className={field}>
        枚数（1枚ごとに無料枠か料金を消費）
        <select
          className={input}
          value={Math.min(count, Math.max(1, maximum))}
          onChange={(event) => setCount(Number(event.target.value))}
        >
          {Array.from({ length: Math.max(1, maximum) }, (_, index) => index + 1).map((value) => (
            <option key={value} value={value}>
              {value}枚
            </option>
          ))}
        </select>
      </label>
      <p className={muted}>
        {room > 0
          ? "空いているマスに、左上から順に入れます。"
          : "空いているマスがありません。行を追加してください。"}
      </p>
      {error && (
        <p role="alert" className={notice.error}>
          {error}
        </p>
      )}
      <button
        type="submit"
        className={button.primary}
        disabled={disabled || room === 0 || !isValidRule(rule)}
      >
        生成
      </button>
    </form>
  )
}
