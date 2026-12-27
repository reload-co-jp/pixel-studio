import { z } from "zod"
import { schemaVersion } from "./common"

/** アプリ単位の設定。APIキーは別に扱い、ここには含めない。 */
export const settingsSchema = z.object({
  schemaVersion,
  provider: z.literal("gemini"),
  model: z.string().min(1).max(100),
})
