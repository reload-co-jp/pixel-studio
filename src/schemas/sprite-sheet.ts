import { z } from "zod"
import { nameSchema, schemaVersion, sizeSchema } from "./common"

/** 書き出すスプライトシートの情報。特定のゲームエンジンに依存しない。 */
export const spriteSheetSchema = z.object({
  schemaVersion,
  name: nameSchema,
  /** 同じフォルダーにあるPNGのファイル名。 */
  image: z.string().min(1),
  size: sizeSchema,
  fps: z.number(),
  loop: z.boolean(),
  frames: z.array(
    z.object({
      x: z.int().min(0),
      y: z.int().min(0),
      width: z.int().min(1),
      height: z.int().min(1),
      durationMs: z.number(),
    }),
  ),
})
