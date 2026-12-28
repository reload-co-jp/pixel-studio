import type { Size } from "../../domain/asset/asset"
import type { ReferenceImage } from "../../domain/generation/generation"

export type ImageRequest = {
  prompt: string
  references: readonly ReferenceImage[]
  /** 仕上がりのドット数。Providerは縦横比を合わせるために使う。 */
  targetSize: Size
  transparent: boolean
}

/** 特定のAIサービスに依存しない画像生成の窓口。 */
export type AiProvider = {
  /** 画像を1枚生成し、PNGで返す。 */
  generateImage(request: ImageRequest, signal: AbortSignal): Promise<Uint8Array<ArrayBuffer>>
  /** 画像を生成せずに、APIキーとモデルを利用できるか確認する。 */
  verify(signal: AbortSignal): Promise<void>
}

export type AiModel = { id: string; label: string; supportsTransparency: boolean }

export type AiProviderDefinition = {
  label: string
  /** 無料枠や料金について、設定画面に示す説明。 */
  notice: string
  /** このサービスでのAPIキーの呼び方。 */
  keyLabel: string
  /** APIキーを取得するページ。 */
  keyUrl: string
  needsAccountId: boolean
  models: readonly [AiModel, ...AiModel[]]
  create(config: { apiKey: string; model: string; accountId: string }): AiProvider
}
