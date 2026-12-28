import { isTauri } from "@tauri-apps/api/core"
import { z } from "zod"
import type { Size } from "../../../domain/asset/asset"
import { decodeBase64 } from "../../../shared/base64"
import { AppError } from "../../../shared/errors"
import { browserImageConverter, type ImageConverter } from "../convert-image"
import type { AiProvider, AiProviderDefinition } from "../provider"
import { requestJson } from "./request-json"

const SERVICE = "Cloudflare Workers AI"
const API = "https://api.cloudflare.com/client/v4"
/** CORSに対応していないため、Web版ではvite.config.tsの中継を通す。 */
const RELAY = "/cloudflare-api"
const GENERATE_TIMEOUT = 180_000
const VERIFY_TIMEOUT = 20_000

const MODELS = [
  {
    id: "@cf/black-forest-labs/flux-2-klein-4b",
    label: "FLUX.2 klein 4B（無料枠は1日に約90枚）",
    supportsTransparency: false,
  },
  {
    id: "@cf/black-forest-labs/flux-2-klein-9b",
    label: "FLUX.2 klein 9B（高品質。無料枠は1日に約7枚）",
    supportsTransparency: false,
  },
] as const

/** 参考画像は512×512より小さい必要がある。 */
const MAXIMUM_REFERENCE_SIDE = 511
const MINIMUM_SIDE = 256
const MAXIMUM_SIDE = 1920
const SIDE_STEP = 16
/** 1メガピクセルまでは、小さくしても消費する無料枠が変わらない。 */
const OUTPUT_AREA = 1024 * 1024

/** 縦横比を保ち、1メガピクセルに収まる出力サイズ。極端に細長い場合は、対応範囲に丸める。 */
export const outputSize = ({ width, height }: Size): Size => {
  const side = (ratio: number): number => {
    const exact = Math.sqrt(OUTPUT_AREA * ratio)
    const clamped = Math.min(MAXIMUM_SIDE, Math.max(MINIMUM_SIDE, exact))
    return Math.floor(clamped / SIDE_STEP) * SIDE_STEP
  }
  return { width: side(width / height), height: side(height / width) }
}

const imageSchema = z.object({ result: z.object({ image: z.string().min(1) }) })
const modelsSchema = z.object({ result: z.array(z.object({ name: z.string() })) })
const errorSchema = z.object({
  errors: z
    .array(z.object({ code: z.number().optional(), message: z.string().default("") }))
    .default([]),
})

const DAILY_LIMIT = 3036
const PAID_ONLY = 5035
const NO_SUCH_MODEL = [5007, 5028, 3042]

const unavailable = (): AppError =>
  new AppError(
    "ai-failed",
    "この配信方法では、Cloudflare Workers AIを利用できません。デスクトップ版、またはpnpm devかpnpm previewで起動したWeb版を使ってください。",
  )

const toHttpError = async (response: Response): Promise<AppError> => {
  const body: unknown = await response.json().catch(() => undefined)
  const parsed = errorSchema.safeParse(body)
  const { status } = response
  // 中継のない静的サーバーは、Cloudflareの形式ではない応答を返す。
  if (!parsed.success && (status === 404 || status === 405)) return unavailable()
  const errors = parsed.success ? parsed.data.errors : []
  const has = (...codes: number[]): boolean =>
    errors.some(({ code }) => code !== undefined && codes.includes(code))
  if (has(DAILY_LIMIT)) {
    return new AppError(
      "ai-failed",
      "Cloudflare Workers AIの1日の無料枠を使い切りました。日本時間の午前9時に回復します。",
    )
  }
  if (has(PAID_ONLY)) {
    return new AppError(
      "ai-failed",
      "選択したモデルには、Cloudflareの有料プランが必要です。設定画面で変更してください。",
    )
  }
  if (has(...NO_SUCH_MODEL)) {
    return new AppError("ai-failed", "選択したモデルを利用できません。設定画面で変更してください。")
  }
  if (status === 401 || status === 403) {
    return new AppError(
      "ai-auth",
      "CloudflareのAPIトークンかアカウントIDが正しくないか、Workers AIの権限がありません。設定画面で確認してください。",
    )
  }
  if (status === 404) {
    return new AppError("ai-auth", "CloudflareのアカウントIDが正しくありません。設定画面で確認してください。")
  }
  if (status === 429 || status >= 500) {
    return new AppError(
      "ai-failed",
      "Cloudflare Workers AIが混み合っています。時間をおいて再試行してください。",
    )
  }
  const message = errors.find((error) => error.message)?.message
  const reason = message ? `（${message.slice(0, 300)}）` : ""
  return new AppError("ai-failed", `Cloudflare Workers AIがリクエストを受け付けませんでした${reason}。`)
}

/** デスクトップ版ではTauriを通してCloudflareへ、Web版では中継へ送る。 */
const send: typeof fetch = async (input, init) => {
  const url = String(input)
  if (!isTauri()) return fetch(url.replace(API, RELAY), init)
  const { fetch: tauriFetch } = await import("@tauri-apps/plugin-http")
  return tauriFetch(url, init)
}

type Config = { apiKey: string; model: string; accountId: string }

export const createCloudflareProvider = (
  { apiKey, model, accountId }: Config,
  fetcher: typeof fetch = send,
  converter: ImageConverter = browserImageConverter,
): AiProvider => {
  const call = (
    path: string,
    init: RequestInit,
    signal: AbortSignal,
    timeout: number,
  ): Promise<unknown> =>
    requestJson(
      `${API}/accounts/${encodeURIComponent(accountId)}/ai/${path}`,
      { ...init, headers: { Authorization: `Bearer ${apiKey}` } },
      { fetcher, service: SERVICE, signal, timeout, toError: toHttpError },
    )

  return {
    async generateImage({ prompt, references, targetSize }, signal) {
      const { width, height } = outputSize(targetSize)
      const images = await Promise.all(
        references.map((image) => converter.toOpaquePng(image, MAXIMUM_REFERENCE_SIDE)),
      )
      // 参考画像がなくても、multipart形式だけを受け付ける。
      const body = new FormData()
      body.append("prompt", prompt)
      body.append("width", String(width))
      body.append("height", String(height))
      images.forEach((bytes, index) =>
        body.append(
          `input_image_${index}`,
          new Blob([bytes], { type: "image/png" }),
          `reference-${index}.png`,
        ),
      )
      const response = await call(`run/${model}`, { method: "POST", body }, signal, GENERATE_TIMEOUT)
      const parsed = imageSchema.safeParse(response)
      if (!parsed.success) {
        throw new AppError("ai-failed", "Cloudflare Workers AIの応答を読み取れませんでした。", {
          cause: parsed.error,
        })
      }
      let image: Uint8Array<ArrayBuffer>
      try {
        image = decodeBase64(parsed.data.result.image)
      } catch (cause) {
        throw new AppError("ai-failed", "生成された画像を読み取れませんでした。", { cause })
      }
      return converter.toPng(image)
    },
    async verify(signal) {
      const name = model.slice(model.lastIndexOf("/") + 1)
      const response = await call(
        `models/search?search=${encodeURIComponent(name)}`,
        { method: "GET" },
        signal,
        VERIFY_TIMEOUT,
      )
      const parsed = modelsSchema.safeParse(response)
      if (!parsed.success || !parsed.data.result.some((found) => found.name === model)) {
        throw new AppError("ai-failed", "選択したモデルを利用できません。設定画面で変更してください。")
      }
    },
  }
}

export const cloudflare: AiProviderDefinition = {
  label: SERVICE,
  notice:
    "毎日リセットされる無料枠があり、Workersの無料プランでは、使い切っても課金されずエラーになります。背景は透過できないため、生成後に「整形」で透明にします。",
  keyLabel: "APIトークン",
  keyUrl: "https://dash.cloudflare.com/?to=/:account/ai/workers-ai",
  needsAccountId: true,
  models: MODELS,
  create: (config) => createCloudflareProvider(config),
}
