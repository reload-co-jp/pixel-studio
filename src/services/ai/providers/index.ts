import type { z } from "zod"
import { settingsSchema } from "../../../schemas/settings"
import type { AiModel, AiProviderDefinition } from "../provider"
import { cloudflare } from "./cloudflare"
import { gemini } from "./gemini"

type Settings = z.infer<typeof settingsSchema>

/** 利用できるProvider。追加するときは、設定スキーマのproviderにも同じ名前を加える。 */
export const PROVIDERS: Record<Settings["provider"], AiProviderDefinition> = {
  cloudflare,
  gemini,
}

export const PROVIDER_NAMES = settingsSchema.shape.provider.options

/** 保存済みのモデルが廃止されていた場合は、既定のモデルを使う。 */
export const selectModel = ({ provider, model }: Pick<Settings, "provider" | "model">): AiModel => {
  const { models } = PROVIDERS[provider]
  return models.find(({ id }) => id === model) ?? models[0]
}
