import { z } from "zod"
import { idSchema, nameSchema, relativePathSchema, schemaVersion, sizeSchema } from "./common"

/** characters/<id>/animations/<id>/animation.json */
export const animationSchema = z.object({
  schemaVersion,
  id: idSchema,
  name: nameSchema,
  fps: z.number().min(1).max(60),
  loop: z.boolean(),
  /** 全フレーム共通のキャンバスサイズ。 */
  canvas: sizeSchema,
  frames: z.array(z.object({ image: relativePathSchema })).min(1).max(64),
})
