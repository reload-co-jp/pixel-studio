import { z } from "zod"
import {
  idSchema,
  nameSchema,
  relativePathSchema,
  schemaVersion,
  sizeSchema,
  timestampSchema,
} from "./common"

export const ACTIONS = ["idle", "walk", "run", "attack", "work", "damage", "death"] as const
export const MAX_FRAMES = 16
export const MAX_FPS = 30

const frameSchema = z
  .object({
    /** 使用する画像。まだ生成できていないフレームはnull。 */
    image: relativePathSchema.nullable(),
    /** 再生成する前の画像も含む、このフレームのすべての画像。 */
    variants: z.array(relativePathSchema),
    /** 再生と書き出しのときに画像をずらす量。画像ファイル自体は変更しない。 */
    offsetX: z.int(),
    offsetY: z.int(),
  })
  .refine(
    ({ image, variants }) => image === null || variants.includes(image),
    "使用する画像がvariantsに含まれていません",
  )

/** characters/<id>/animations/<id>/animation.json */
export const animationSchema = z.object({
  schemaVersion,
  id: idSchema,
  createdAt: timestampSchema,
  name: nameSchema,
  /** 自由に指定した動作ではnull。 */
  action: z.enum(ACTIONS).nullable(),
  /** AIに伝える動作の説明。 */
  description: z.string().max(2000),
  fps: z.int().min(1).max(MAX_FPS),
  loop: z.boolean(),
  /** 全フレーム共通のキャンバスサイズ。 */
  canvas: sizeSchema,
  frames: z.array(frameSchema).min(1).max(MAX_FRAMES),
})
