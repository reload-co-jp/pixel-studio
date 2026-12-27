import { useState } from "react"
import type { CharacterInput } from "../../domain/asset/asset"
import { formatPalette, parsePalette } from "../../domain/project/palette"
import { field, input, muted } from "../styles/common.css"
import { FormDialog } from "./form-dialog"
import { PaletteField } from "./palette-field"

type Props = {
  character: CharacterInput
  onSubmit: (input: CharacterInput) => Promise<void>
  onClose: () => void
}

export const CharacterDialog = ({ character, onSubmit, onClose }: Props) => {
  const [description, setDescription] = useState(character.description)
  const [appearance, setAppearance] = useState(character.appearance)
  const [stylePrompt, setStylePrompt] = useState(character.stylePrompt)
  const [palette, setPalette] = useState(formatPalette(character.palette))

  return (
    <FormDialog
      title="キャラクター情報"
      submitLabel="保存"
      onSubmit={async () =>
        onSubmit({ description, appearance, stylePrompt, palette: parsePalette(palette) })
      }
      onClose={onClose}
    >
      <label className={field}>
        説明（任意）
        <textarea
          className={input}
          rows={2}
          maxLength={2000}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
      </label>
      <p className={muted}>以下は、このキャラクターの編集とアニメーションの生成に使います。</p>
      <label className={field}>
        外見の特徴（任意）
        <textarea
          className={input}
          rows={3}
          maxLength={4000}
          value={appearance}
          placeholder="例：短い銀髪、青いマント、右手に剣"
          onChange={(event) => setAppearance(event.target.value)}
        />
      </label>
      <label className={field}>
        絵柄の指定（任意）
        <textarea
          className={input}
          rows={2}
          maxLength={4000}
          value={stylePrompt}
          onChange={(event) => setStylePrompt(event.target.value)}
        />
      </label>
      <PaletteField value={palette} onChange={setPalette} />
    </FormDialog>
  )
}
