import { z } from "zod"
import { schemaVersion } from "./common"
import { MAX_CANDIDATES } from "./generation"

/** アプリ単位の設定。APIキーは別に扱い、ここには含めない。 */
export const settingsSchema = z.object({
  schemaVersion,
  provider: z.enum(["cloudflare", "gemini"]),
  model: z.string().min(1).max(100),
  /** アカウントの指定が必要なProviderで使う。秘密の情報ではない。 */
  accountId: z.string().max(100).default(""),
  /** AI生成画面で最初に選ばれている候補数。 */
  candidateCount: z.int().min(1).max(MAX_CANDIDATES).default(2),
})
