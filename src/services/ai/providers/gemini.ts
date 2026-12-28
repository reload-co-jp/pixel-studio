import { z } from "zod"
import type { Size } from "../../../domain/asset/asset"
import { decodeBase64, encodeBase64 } from "../../../shared/base64"
import { AppError } from "../../../shared/errors"
import type { AiProvider, AiProviderDefinition } from "../provider"

const API = "https://generativelanguage.googleapis.com/v1beta"
const GENERATE_TIMEOUT = 180_000
const VERIFY_TIMEOUT = 20_000

const MODELS = [
  { id: "gemini-nano-banana-3", label: "Nano Banana 3", supportsTransparency: true },
  { id: "gemini-nano-banana-2.1", label: "Nano Banana 2.1", supportsTransparency: false },
  { id: "gemini-3.1-flash-image", label: "Nano Banana 2", supportsTransparency: false },
] as const

const ASPECT_RATIOS = [
  "1:1", "2:3", "3:2", "3:4", "4:3", "4:5", "5:4",
  "9:16", "16:9", "21:9", "1:8", "8:1", "1:4", "4:1",
] as const

/** 対応する縦横比のうち、指定サイズに最も近いもの。 */
export const nearestAspectRatio = ({ width, height }: Size): string => {
  const target = Math.log(width / height)
  const distance = (ratio: string): number => {
    const [w = 1, h = 1] = ratio.split(":").map(Number)
    return Math.abs(Math.log(w / h) - target)
  }
  return ASPECT_RATIOS.reduce((best, ratio) => (distance(ratio) < distance(best) ? ratio : best))
}

const interactionSchema = z.object({
  status: z.string().optional(),
  steps: z
    .array(
      z.object({
        type: z.string(),
        content: z
          .array(
            z.object({ type: z.string(), data: z.string().optional(), text: z.string().optional() }),
          )
          .optional(),
      }),
    )
    .default([]),
  errors: z.array(z.object({ message: z.string().optional() })).optional(),
})

const errorBodySchema = z.object({
  error: z.object({
    message: z.string().default(""),
    details: z.array(z.object({ reason: z.string().optional() })).default([]),
  }),
})

const toHttpError = async (response: Response): Promise<AppError> => {
  const body: unknown = await response.json().catch(() => undefined)
  // エンドポイントによって、エラーが配列に包まれて返る。
  const parsed = errorBodySchema.safeParse(Array.isArray(body) ? body[0] : body)
  const detail = parsed.success ? parsed.data.error : undefined
  const { status } = response
  const explanation = detail?.message ? `（${detail.message.slice(0, 300)}）` : ""
  if (status === 401 || detail?.details.some(({ reason }) => reason === "API_KEY_INVALID")) {
    return new AppError("ai-auth", "APIキーが正しくありません。設定画面で確認してください。")
  }
  if (status === 403) {
    return new AppError("ai-auth", "このAPIキーにはGemini APIを利用する権限がありません。")
  }
  if (status === 404) {
    return new AppError("ai-failed", "選択したモデルを利用できません。設定画面で変更してください。")
  }
  // 残高不足は、ドキュメントにある402のほか、429で返ることもあるため、文章でも判定する。
  if (status === 402 || /prepay\w* credit.*depleted/i.test(detail?.message ?? "")) {
    return new AppError(
      "ai-failed",
      "Gemini APIの前払い残高がなくなりました。Google AI Studio（https://aistudio.google.com/billing）で残高を追加してから、再試行してください。",
    )
  }
  if (status === 429) {
    return new AppError(
      "ai-failed",
      // 無料枠のキーでも接続確認は成功するため、画像生成に課金設定が必要なことをここで伝える。
      `Gemini APIの利用上限に達しました。画像生成に無料枠はありません。Google AI Studioでキーのプロジェクトに課金を設定しているか確認してください。設定済みの場合は、時間をおいて再試行してください${explanation}。`,
    )
  }
  if (status >= 500) {
    return new AppError("ai-failed", "Gemini APIが混み合っています。時間をおいて再試行してください。")
  }
  return new AppError("ai-failed", `Gemini APIがリクエストを受け付けませんでした${explanation}。`)
}

const extractImage = (body: unknown): Uint8Array<ArrayBuffer> => {
  const parsed = interactionSchema.safeParse(body)
  if (!parsed.success) {
    throw new AppError("ai-failed", "Gemini APIの応答を読み取れませんでした。", { cause: parsed.error })
  }
  // 途中経過の画像はthoughtステップに入るため、最終出力だけを見る。
  const outputs = parsed.data.steps
    .filter(({ type }) => type === "model_output")
    .flatMap(({ content }) => content ?? [])
  const data = outputs.findLast((block) => block.type === "image" && block.data)?.data
  if (!data) {
    const explanation = [
      ...outputs.map(({ text }) => text),
      ...(parsed.data.errors ?? []).map(({ message }) => message),
    ].find(Boolean)
    const reason = explanation ? `（AIの返答：${explanation.slice(0, 300)}）` : ""
    throw new AppError(
      "ai-failed",
      `画像が生成されませんでした。プロンプトを変えて再試行してください${reason}。`,
    )
  }
  try {
    return decodeBase64(data)
  } catch (cause) {
    throw new AppError("ai-failed", "生成された画像を読み取れませんでした。", { cause })
  }
}

export const createGeminiProvider = (
  { apiKey, model }: { apiKey: string; model: string },
  fetcher: typeof fetch = (...args) => fetch(...args),
): AiProvider => {
  // CORSで拒否されるため、Api-Revisionなどの追加ヘッダーは送らない。
  const call = async (
    path: string,
    init: RequestInit,
    signal: AbortSignal,
    timeout: number,
  ): Promise<unknown> => {
    const limit = AbortSignal.timeout(timeout)
    try {
      const response = await fetcher(`${API}/${path}`, {
        ...init,
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        signal: AbortSignal.any([signal, limit]),
      })
      if (!response.ok) throw await toHttpError(response)
      return await response.json()
    } catch (cause) {
      signal.throwIfAborted()
      if (cause instanceof AppError) throw cause
      throw new AppError(
        "ai-failed",
        limit.aborted
          ? "Gemini APIの応答に時間がかかりすぎたため中断しました。再試行してください。"
          : "Gemini APIに接続できませんでした。ネットワーク接続を確認してください。",
        { cause },
      )
    }
  }

  return {
    async generateImage({ prompt, references, targetSize, transparent }, signal) {
      const supportsTransparency = MODELS.some(
        ({ id, supportsTransparency: supported }) => id === model && supported,
      )
      const body = {
        model,
        // 生成内容をGoogle側のInteractionとして保存させない。
        store: false,
        input: [
          { type: "text", text: prompt },
          ...references.map(({ mimeType, bytes }) => ({
            type: "image",
            mime_type: mimeType,
            data: encodeBase64(bytes),
          })),
        ],
        response_format: {
          type: "image",
          mime_type: "image/png",
          delivery: "inline",
          aspect_ratio: nearestAspectRatio(targetSize),
          image_size: "1K",
          ...(supportsTransparency && { background: transparent ? "transparent" : "opaque" }),
        },
      }
      return extractImage(
        await call(
          "interactions",
          { method: "POST", body: JSON.stringify(body) },
          signal,
          GENERATE_TIMEOUT,
        ),
      )
    },
    async verify(signal) {
      await call(`models/${encodeURIComponent(model)}`, { method: "GET" }, signal, VERIFY_TIMEOUT)
    },
  }
}

export const gemini: AiProviderDefinition = {
  label: "Google Gemini",
  models: MODELS,
  create: (config) => createGeminiProvider(config),
}
