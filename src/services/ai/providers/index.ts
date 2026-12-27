import type { z } from "zod"
import type { settingsSchema } from "../../../schemas/settings"
import type { AiModel, AiProviderDefinition } from "../provider"
import { gemini } from "./gemini"

type Settings = z.infer<typeof settingsSchema>

/** 利用できるProvider。追加するときは、設定スキーマのproviderにも同じ名前を加える。 */
export const PROVIDERS: Record<Settings["provider"], AiProviderDefinition> = { gemini }

/** 保存済みのモデルが廃止されていた場合は、既定のモデルを使う。 */
export const selectModel = ({ provider, model }: Pick<Settings, "provider" | "model">): AiModel => {
  const { models } = PROVIDERS[provider]
  return models.find(({ id }) => id === model) ?? models[0]
}
