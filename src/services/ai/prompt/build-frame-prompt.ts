import { ACTION_PRESETS, type Animation } from "../../../domain/animation/animation"

export type FramePromptContext = {
  projectStyle: string
  characterNotes: string
  /** 再生成するときの追加の指示。 */
  instruction: string
  transparent: boolean
}

const describePose = ({ action, frames, loop }: Animation, index: number): string => {
  const preset = action && ACTION_PRESETS[action]
  // フレーム数を変えた場合は、最も近い段階のポーズを使う。
  const position = preset
    ? Math.min(preset.poses.length - 1, Math.floor((index * preset.poses.length) / frames.length))
    : 0
  const pose = preset?.poses[position]
  const last = loop ? frames.length : Math.max(1, frames.length - 1)
  const progress = Math.round((index / last) * 100)
  return [
    `This is frame ${index + 1} of ${frames.length}, ${progress}% through the motion.`,
    loop && "The animation loops, so the last frame must lead back into the first.",
    pose && `Pose: ${pose}.`,
  ]
    .filter(Boolean)
    .join(" ")
}

/** 基準画像から、アニメーションの1フレームを描かせる指示を作る。 */
export const buildFramePrompt = (
  animation: Animation,
  index: number,
  { projectStyle, characterNotes, instruction, transparent }: FramePromptContext,
): string => {
  const { width, height } = animation.canvas
  return [
    "Redraw the attached game character sprite as one frame of a pixel art animation.",
    `Action: ${animation.action ?? animation.name}.${animation.description ? ` ${animation.description}` : ""}`,
    describePose(animation, index),
    instruction.trim() && `Additional instruction for this frame:\n${instruction.trim()}`,
    "Change only the pose. Keep exactly the same character: design, face, hair, clothes, equipment, facing direction, outline style and colors.",
    "Keep the same scale, the same position in the frame and the same ground line as the attached image. Do not zoom, crop or re-center.",
    characterNotes.trim() && `Character notes:\n${characterNotes.trim()}`,
    projectStyle.trim() && `Art style:\n${projectStyle.trim()}`,
    `Draw on a strict ${width}x${height} logical pixel grid, scaled up so that every logical pixel is one uniform square block of a single flat color. No anti-aliasing, blur or gradients.`,
    transparent
      ? "The background must be fully transparent, with no shadow or floor."
      : "Fill the background with one flat solid color that does not appear in the character, with no shadow or floor.",
    "Output exactly one image with one character, without text, grid lines, motion lines or multiple views.",
  ]
    .filter(Boolean)
    .join("\n\n")
}
