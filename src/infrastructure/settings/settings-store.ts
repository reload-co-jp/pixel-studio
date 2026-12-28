import { z } from "zod"
import { SCHEMA_VERSION } from "../../schemas/common"
import { settingsSchema } from "../../schemas/settings"
import { AppError } from "../../shared/errors"

export type Settings = z.infer<typeof settingsSchema>
export type AiSettings = Omit<Settings, "schemaVersion"> & {
  apiKey: string
  /** falseの場合、APIキーはアプリを閉じるまでの間だけ保持する。 */
  rememberKey: boolean
}

export type SettingsStore = {
  /** Providerを指定すると、保存済みの選択の代わりに、そのProviderのキーを読み込む。 */
  load(provider?: Settings["provider"]): AiSettings
  save(settings: AiSettings): void
}

const SETTINGS = "pixel-studio:settings"
/** 別のサービスへキーを送らないよう、Providerごとに分ける。Geminiは以前の名前を引き継ぐ。 */
const API_KEYS: Record<Settings["provider"], string> = {
  cloudflare: "pixel-studio:api-key:cloudflare",
  gemini: "pixel-studio:api-key",
}

const parseSettings = (text: string | null): Omit<Settings, "schemaVersion"> => {
  try {
    return settingsSchema.parse(JSON.parse(text ?? ""))
  } catch {
    // 未設定または読めない場合。空のモデル名は既定のモデルとして扱われる。
    return { provider: "cloudflare", model: "", accountId: "", candidateCount: 2 }
  }
}

/** APIキーはプロジェクトの保存領域から切り離し、素材の書き出しに混ざらないようにする。 */
export const createSettingsStore = (persistent: Storage, session: Storage): SettingsStore => ({
  load(requested) {
    const saved = parseSettings(persistent.getItem(SETTINGS))
    const provider = requested ?? saved.provider
    const remembered = persistent.getItem(API_KEYS[provider])
    return {
      provider,
      model: saved.model,
      accountId: saved.accountId,
      candidateCount: saved.candidateCount,
      apiKey: remembered ?? session.getItem(API_KEYS[provider]) ?? "",
      rememberKey: remembered !== null,
    }
  },
  save({ provider, model, accountId, candidateCount, apiKey, rememberKey }) {
    const settings: Settings = {
      schemaVersion: SCHEMA_VERSION,
      provider,
      model,
      accountId: accountId.trim(),
      candidateCount,
    }
    const name = API_KEYS[provider]
    const key = apiKey.trim()
    try {
      persistent.setItem(SETTINGS, JSON.stringify(settings))
      persistent.removeItem(name)
      session.removeItem(name)
      if (key) (rememberKey ? persistent : session).setItem(name, key)
    } catch (cause) {
      throw new AppError("storage-failed", "設定を保存できませんでした。", { cause })
    }
  },
})
