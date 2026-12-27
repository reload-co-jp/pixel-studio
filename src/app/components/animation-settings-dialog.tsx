import { useState } from "react"
import type { Animation } from "../../domain/animation/animation"
import { MAX_FPS } from "../../schemas/animation"
import { field, input, row } from "../styles/common.css"
import { FormDialog } from "./form-dialog"
import { NumberField } from "./number-field"

type Settings = Pick<Animation, "name" | "fps" | "loop">
type Props = {
  initial: Settings
  onSubmit: (settings: Settings) => Promise<void>
  onClose: () => void
}

export const AnimationSettingsDialog = ({ initial, onSubmit, onClose }: Props) => {
  const [name, setName] = useState(initial.name)
  const [fps, setFps] = useState(initial.fps)
  const [loop, setLoop] = useState(initial.loop)
  return (
    <FormDialog
      title="再生設定"
      submitLabel="保存"
      canSubmit={name.trim() !== "" && Number.isInteger(fps) && fps >= 1 && fps <= MAX_FPS}
      onSubmit={() => onSubmit({ name, fps, loop })}
      onClose={onClose}
    >
      <label className={field}>
        動作名
        <input
          className={input}
          value={name}
          maxLength={100}
          required
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <NumberField label={`FPS（1〜${MAX_FPS}）`} value={fps} min={1} max={MAX_FPS} onChange={setFps} />
      <label className={row}>
        <input type="checkbox" checked={loop} onChange={(event) => setLoop(event.target.checked)} />
        ループ再生
      </label>
    </FormDialog>
  )
}
