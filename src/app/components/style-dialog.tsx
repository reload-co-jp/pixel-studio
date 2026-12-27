import { useState } from "react"
import { formatPalette, parsePalette } from "../../domain/project/palette"
import type {
  ProjectPalette,
  ProjectStyle,
  ProjectStyleInput,
} from "../../domain/project/project"
import { field, input, muted } from "../styles/common.css"
import { FormDialog } from "./form-dialog"
import { PaletteField } from "./palette-field"
import { isValidTargetSize, SizeFields } from "./size-fields"

type Props = {
  style: ProjectStyle
  palette: ProjectPalette
  onSubmit: (input: ProjectStyleInput) => Promise<void>
  onClose: () => void
}

export const StyleDialog = ({ style, palette, onSubmit, onClose }: Props) => {
  const [prompt, setPrompt] = useState(style.prompt)
  const [size, setSize] = useState(style.defaultCanvas)
  const [colors, setColors] = useState(formatPalette(palette.colors))

  return (
    <FormDialog
      title="共通スタイル"
      submitLabel="保存"
      canSubmit={isValidTargetSize(size)}
      onSubmit={async () => onSubmit({ prompt, defaultCanvas: size, colors: parsePalette(colors) })}
      onClose={onClose}
    >
      <p className={muted}>このプロジェクトのAI生成すべてに使います。</p>
      <label className={field}>
        絵柄の指定（任意）
        <textarea
          className={input}
          rows={4}
          maxLength={4000}
          value={prompt}
          placeholder="例：黒い輪郭線、2頭身、影は2段階"
          onChange={(event) => setPrompt(event.target.value)}
        />
      </label>
      <SizeFields size={size} onChange={setSize} />
      <PaletteField value={colors} onChange={setColors} />
    </FormDialog>
  )
}
