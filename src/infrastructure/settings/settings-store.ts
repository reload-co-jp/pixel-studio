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

export type SettingsStore = { load(): AiSettings; save(settings: AiSettings): void }

const SETTINGS = "pixel-studio:settings"
const API_KEY = "pixel-studio:api-key"

const parseSettings = (text: string | null): Omit<Settings, "schemaVersion"> => {
  try {
    return settingsSchema.parse(JSON.parse(text ?? ""))
  } catch {
    // 未設定または読めない場合。空のモデル名は既定のモデルとして扱われる。
    return { provider: "gemini", model: "", candidateCount: 2 }
  }
}

/** APIキーはプロジェクトの保存領域から切り離し、素材の書き出しに混ざらないようにする。 */
export const createSettingsStore = (persistent: Storage, session: Storage): SettingsStore => ({
  load() {
    const { provider, model, candidateCount } = parseSettings(persistent.getItem(SETTINGS))
    const remembered = persistent.getItem(API_KEY)
    return {
      provider,
      model,
      candidateCount,
      apiKey: remembered ?? session.getItem(API_KEY) ?? "",
      rememberKey: remembered !== null,
    }
  },
  save({ provider, model, candidateCount, apiKey, rememberKey }) {
    const settings: Settings = { schemaVersion: SCHEMA_VERSION, provider, model, candidateCount }
    const key = apiKey.trim()
    try {
      persistent.setItem(SETTINGS, JSON.stringify(settings))
      persistent.removeItem(API_KEY)
      session.removeItem(API_KEY)
      if (key) (rememberKey ? persistent : session).setItem(API_KEY, key)
    } catch (cause) {
      throw new AppError("storage-failed", "設定を保存できませんでした。", { cause })
    }
  },
})
