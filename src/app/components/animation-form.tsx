import { useState } from "react"
import { ACTION_PRESETS, type Action, type AnimationInput } from "../../domain/animation/animation"
import { ACTIONS, MAX_FPS, MAX_FRAMES } from "../../schemas/animation"
import { button, field, input, muted, row } from "../styles/common.css"
import * as styles from "./generation-form.css"
import { NumberField } from "./number-field"

type Props = { disabled: boolean; onSubmit: (input: AnimationInput) => void }

const fromPreset = (action: Action): AnimationInput => {
  const { label, frameCount, fps, loop } = ACTION_PRESETS[action]
  return { name: label, action, description: "", frameCount, fps, loop }
}

const isBetween = (value: number, maximum: number): boolean =>
  Number.isInteger(value) && value >= 1 && value <= maximum

export const AnimationForm = ({ disabled, onSubmit }: Props) => {
  const [draft, setDraft] = useState(() => fromPreset("idle"))
  const change = (values: Partial<AnimationInput>): void =>
    setDraft((previous) => ({ ...previous, ...values }))
  const { action, name, description, frameCount, fps, loop } = draft
  const valid =
    name.trim() !== "" &&
    (action !== null || description.trim() !== "") &&
    isBetween(frameCount, MAX_FRAMES) &&
    isBetween(fps, MAX_FPS)

  return (
    <form
      className={styles.form}
      aria-label="新しいアニメーション"
      onSubmit={(event) => {
        event.preventDefault()
        onSubmit(draft)
      }}
    >
      <h2>新しいアニメーション</h2>
      <label className={field}>
        動作
        <select
          className={input}
          value={action ?? "custom"}
          onChange={(event) => {
            const next = ACTIONS.find((value) => value === event.target.value)
            if (next) setDraft(fromPreset(next))
            else change({ action: null, name: "" })
          }}
        >
          {ACTIONS.map((value) => (
            <option key={value} value={value}>
              {ACTION_PRESETS[value].label}
            </option>
          ))}
          <option value="custom">自由に指定</option>
        </select>
      </label>
      <label className={field}>
        動作名
        <input
          className={input}
          value={name}
          maxLength={100}
          required
          onChange={(event) => change({ name: event.target.value })}
        />
      </label>
      <label className={field}>
        動作の説明{action !== null && "（任意）"}
        <textarea
          className={input}
          rows={3}
          maxLength={2000}
          required={action === null}
          value={description}
          placeholder="例：右手の剣を上から振り下ろす"
          onChange={(event) => change({ description: event.target.value })}
        />
      </label>
      <NumberField
        label={`フレーム数（1〜${MAX_FRAMES}）`}
        value={frameCount}
        min={1}
        max={MAX_FRAMES}
        onChange={(value) => change({ frameCount: value })}
      />
      <NumberField
        label={`FPS（1〜${MAX_FPS}）`}
        value={fps}
        min={1}
        max={MAX_FPS}
        onChange={(value) => change({ fps: value })}
      />
      <label className={row}>
        <input
          type="checkbox"
          checked={loop}
          onChange={(event) => change({ loop: event.target.checked })}
        />
        ループ再生
      </label>
      <p className={muted}>フレームごとに1枚生成します。1枚ごとに無料枠か料金を消費します。</p>
      <button type="submit" className={button.primary} disabled={disabled || !valid}>
        {isBetween(frameCount, MAX_FRAMES) ? `${frameCount}フレームを生成` : "生成"}
      </button>
    </form>
  )
}
