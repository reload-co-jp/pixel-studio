import { describe, expect, test, vi } from "vitest"
import { encodeBase64 } from "../../../shared/base64"
import type { ImageRequest } from "../provider"
import { createGeminiProvider, nearestAspectRatio } from "./gemini"

const API_KEY = "test-key"
const png = new Uint8Array([1, 2, 3])
const request: ImageRequest = {
  prompt: "剣士",
  references: [{ mimeType: "image/webp", bytes: new Uint8Array([9]) }],
  targetSize: { width: 32, height: 48 },
  transparent: true,
}
const image = (bytes: Uint8Array) => ({ type: "image", mime_type: "image/png", data: encodeBase64(bytes) })
const signal = new AbortController().signal

const setup = (body: unknown, status = 200, model = "gemini-nano-banana-3") => {
  const fetcher = vi.fn<typeof fetch>(async () => Response.json(body, { status }))
  return { fetcher, provider: createGeminiProvider({ apiKey: API_KEY, model }, fetcher) }
}
const sentBody = (fetcher: { mock: { calls: Parameters<typeof fetch>[] } }): unknown =>
  JSON.parse(String(fetcher.mock.calls[0]?.[1]?.body))

test("条件と参考画像を送り、最終出力の画像を返す", async () => {
  const { fetcher, provider } = setup({
    status: "completed",
    steps: [
      { type: "thought", summary: [image(new Uint8Array([0]))] },
      { type: "model_output", content: [{ type: "text", text: "done" }, image(png)] },
    ],
  })
  expect(await provider.generateImage(request, signal)).toEqual(png)
  expect(sentBody(fetcher)).toEqual({
    model: "gemini-nano-banana-3",
    store: false,
    input: [
      { type: "text", text: "剣士" },
      { type: "image", mime_type: "image/webp", data: "CQ==" },
    ],
    response_format: {
      type: "image",
      mime_type: "image/png",
      delivery: "inline",
      aspect_ratio: "2:3",
      image_size: "1K",
      background: "transparent",
    },
  })
})

test("APIキーはヘッダーだけで送る", async () => {
  const { fetcher, provider } = setup({ steps: [{ type: "model_output", content: [image(png)] }] })
  await provider.generateImage(request, signal)
  const [url, init] = fetcher.mock.calls[0] ?? []
  expect(new Headers(init?.headers).get("x-goog-api-key")).toBe(API_KEY)
  expect(`${String(url)}${String(init?.body)}`).not.toContain(API_KEY)
})

test("透過に非対応のモデルにはbackgroundを送らない", async () => {
  const { fetcher, provider } = setup(
    { steps: [{ type: "model_output", content: [image(png)] }] },
    200,
    "gemini-3.1-flash-image",
  )
  await provider.generateImage(request, signal)
  expect(sentBody(fetcher)).not.toHaveProperty("response_format.background")
})

describe("エラー", () => {
  const invalidKey = {
    error: { code: 400, message: "API key not valid.", details: [{ reason: "API_KEY_INVALID" }] },
  }
  test.each([
    ["無効なキー", 400, invalidKey, "ai-auth", "APIキーが正しくありません"],
    ["配列に包まれたエラー", 400, [invalidKey], "ai-auth", "APIキーが正しくありません"],
    ["権限不足", 403, {}, "ai-auth", "権限"],
    ["利用上限", 429, {}, "ai-failed", "課金を設定"],
    ["利用上限の理由", 429, { error: { message: "daily quota" } }, "ai-failed", "daily quota"],
    ["残高不足", 402, {}, "ai-failed", "残高"],
    [
      "429で返る残高不足",
      429,
      { error: { message: "Your prepayment credits are depleted. Please go to AI Studio" } },
      "ai-failed",
      "残高",
    ],
    ["サーバー障害", 503, {}, "ai-failed", "時間をおいて"],
    ["その他", 400, { error: { message: "bad size" } }, "ai-failed", "bad size"],
    ["画像なし", 200, { steps: [{ type: "model_output", content: [{ type: "text", text: "拒否理由" }] }] }, "ai-failed", "拒否理由"],
    ["想定外の応答", 200, { steps: "?" }, "ai-failed", "読み取れません"],
  ])("%s", async (_, status, body, code, message) => {
    const { provider } = setup(body, status)
    await expect(provider.generateImage(request, signal)).rejects.toMatchObject({
      code,
      message: expect.stringContaining(message),
    })
  })

  test("通信の失敗", async () => {
    const provider = createGeminiProvider({ apiKey: API_KEY, model: "m" }, async () => {
      throw new TypeError("Failed to fetch")
    })
    await expect(provider.verify(signal)).rejects.toMatchObject({ code: "ai-failed" })
  })

  test("キャンセルはAbortErrorのまま伝える", async () => {
    const controller = new AbortController()
    const provider = createGeminiProvider({ apiKey: API_KEY, model: "m" }, (_, init) => {
      controller.abort()
      return Promise.reject(init?.signal?.reason)
    })
    await expect(provider.generateImage(request, controller.signal)).rejects.toMatchObject({
      name: "AbortError",
    })
  })
})

test.each([
  [32, 32, "1:1"],
  [320, 180, "16:9"],
  [16, 512, "1:8"],
  [48, 64, "3:4"],
])("%d×%dに近い縦横比は%s", (width, height, expected) => {
  expect(nearestAspectRatio({ width, height })).toBe(expected)
})
