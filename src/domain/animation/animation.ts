import type { z } from "zod"
import type { ACTIONS, animationSchema } from "../../schemas/animation"
import { SCHEMA_VERSION } from "../../schemas/common"
import { createId } from "../../shared/id"
import { assetDirectory, type Size } from "../asset/asset"

export type Animation = z.infer<typeof animationSchema>
export type AnimationFrame = Animation["frames"][number]
export type Action = (typeof ACTIONS)[number]
export type AnimationInput = Pick<
  Animation,
  "name" | "action" | "description" | "fps" | "loop"
> & { frameCount: number }

export type ActionPreset = {
  label: string
  frameCount: number
  fps: number
  loop: boolean
  /** 各フレームのポーズ。AIへの指示に使う。 */
  poses: readonly string[]
}

const definePreset = (
  label: string,
  fps: number,
  loop: boolean,
  poses: readonly string[],
): ActionPreset => ({ label, fps, loop, poses, frameCount: poses.length })

export const ACTION_PRESETS: Record<Action, ActionPreset> = {
  idle: definePreset("待機（Idle）", 4, true, [
    "neutral standing pose, relaxed",
    "breathing in, chest and shoulders raised very slightly",
    "top of the breath, body at its highest by one or two pixels",
    "breathing out, returning to the neutral pose",
  ]),
  walk: definePreset("歩く（Walk）", 8, true, [
    "contact pose, left leg forward and right leg back, right arm forward",
    "weight moves onto the left leg, body slightly lower, right foot lifting",
    "passing pose, right leg passing beside the left leg, body slightly higher",
    "contact pose, right leg forward and left leg back, left arm forward",
    "weight moves onto the right leg, body slightly lower, left foot lifting",
    "passing pose, left leg passing beside the right leg, body slightly higher",
  ]),
  run: definePreset("走る（Run）", 12, true, [
    "left foot striking the ground, body leaning forward, right arm forward",
    "left leg pushing off strongly, right knee driving up",
    "both feet off the ground, right leg stretched forward",
    "right foot striking the ground, body leaning forward, left arm forward",
    "right leg pushing off strongly, left knee driving up",
    "both feet off the ground, left leg stretched forward",
  ]),
  attack: definePreset("攻撃（Attack）", 12, false, [
    "ready stance, weight lowered",
    "winding up, weapon or fist pulled far back",
    "start of the swing, body twisting forward",
    "moment of impact, weapon or fist fully extended forward",
    "follow-through, weapon or fist past the target",
    "recovering back to the ready stance",
  ]),
  work: definePreset("作業（Work）", 8, true, [
    "holding a tool in front of the body",
    "raising the tool",
    "tool at its highest point above the head",
    "swinging the tool down",
    "tool hitting the ground in front, body bent forward",
    "lifting the tool back to the starting position",
  ]),
  damage: definePreset("被ダメージ（Damage）", 8, false, [
    "being hit, body jerked backward, pained expression",
    "staggering, knees bent, starting to recover balance",
  ]),
  death: definePreset("戦闘不能（Death）", 6, false, [
    "hit hard, losing balance, body leaning back",
    "knees giving way, falling",
    "body hitting the ground",
    "lying still on the ground",
  ]),
}

export const animationDirectory = (characterId: string, id: string): string =>
  `${assetDirectory("character", characterId)}/animations/${id}`

export const createAnimation = (input: AnimationInput, canvas: Size, now: Date): Animation => ({
  schemaVersion: SCHEMA_VERSION,
  id: createId(input.action ?? "custom"),
  createdAt: now.toISOString(),
  name: input.name.trim(),
  action: input.action,
  description: input.description.trim(),
  fps: input.fps,
  loop: input.loop,
  canvas,
  frames: Array.from({ length: input.frameCount }, () => ({
    image: null,
    variants: [],
    offsetX: 0,
    offsetY: 0,
  })),
})

/** 1枚目はframe-001.png、再生成した画像はframe-001-2.pngのように番号を付ける。 */
export const frameImagePath = (
  characterId: string,
  animationId: string,
  index: number,
  variant: number,
): string => {
  const frame = String(index + 1).padStart(3, "0")
  const suffix = variant === 0 ? "" : `-${variant + 1}`
  return `${animationDirectory(characterId, animationId)}/frame-${frame}${suffix}.png`
}

export const missingFrames = ({ frames }: Animation): number[] =>
  frames.flatMap(({ image }, index) => (image === null ? [index] : []))
