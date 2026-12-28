import { describe, expect, test, vi } from "vitest"
import { encodeBase64 } from "../../../shared/base64"
import type { ImageConverter } from "../convert-image"
import type { ImageRequest } from "../provider"
import { createCloudflareProvider, outputSize } from "./cloudflare"

const model = "@cf/black-forest-labs/flux-2-klein-4b"
const config = { apiKey: "test-token", accountId: "account", model }
const signal = new AbortController().signal
const request: ImageRequest = {
  prompt: "剣士",
  references: [{ mimeType: "image/webp", bytes: new Uint8Array([9]) }],
  targetSize: { width: 32, height: 32 },
  transparent: false,
}
const converter: ImageConverter = {
  toPng: async (bytes) => new Uint8Array([...bytes, 100]),
  toOpaquePng: async ({ bytes }) => new Uint8Array([...bytes, 200]),
}
const setup = (body: unknown, status = 200) => {
  const fetcher = vi.fn<typeof fetch>(async () => Response.json(body, { status }))
  return { fetcher, provider: createCloudflareProvider(config, fetcher, converter) }
}

test("条件と変換した参考画像をmultipartで送り、画像をPNGで返す", async () => {
  const { fetcher, provider } = setup({ success: true, result: { image: encodeBase64(new Uint8Array([1])) } })
  expect(await provider.generateImage(request, signal)).toEqual(new Uint8Array([1, 100]))
  const [url, init] = fetcher.mock.calls[0] ?? []
  expect(url).toBe(`https://api.cloudflare.com/client/v4/accounts/account/ai/run/${model}`)
  // Content-Typeは、区切り文字を含めてfetchに決めさせる。
  expect(init?.headers).toEqual({ Authorization: "Bearer test-token" })
  const body = init?.body
  if (!(body instanceof FormData)) throw new Error("not multipart")
  expect([...body.keys()]).toEqual(["prompt", "width", "height", "input_image_0"])
  expect([body.get("prompt"), body.get("width"), body.get("height")]).toEqual(["剣士", "1024", "1024"])
  const reference = body.get("input_image_0")
  if (!(reference instanceof Blob)) throw new Error("not an image")
  expect(new Uint8Array(await reference.arrayBuffer())).toEqual(new Uint8Array([9, 200]))
})

test("画像を生成せずに、モデルを利用できるか確認する", async () => {
  const { fetcher, provider } = setup({ result: [{ name: model }] })
  await provider.verify(signal)
  expect(String(fetcher.mock.calls[0]?.[0])).toContain("/models/search?search=flux-2-klein-4b")
  await expect(setup({ result: [] }).provider.verify(signal)).rejects.toThrow("モデルを利用できません")
})

describe("エラー", () => {
  const failure = (code: number, message = "") => ({ success: false, errors: [{ code, message }] })
  test.each([
    ["1日の無料枠", 429, failure(3036), "ai-failed", "午前9時"],
    ["混雑", 429, failure(3040), "ai-failed", "混み合って"],
    ["有料モデル", 403, failure(5035), "ai-failed", "有料プラン"],
    ["廃止されたモデル", 410, failure(5028), "ai-failed", "モデルを利用できません"],
    ["無効なトークン", 401, failure(10000), "ai-auth", "APIトークン"],
    ["無効なアカウント", 404, failure(7003), "ai-auth", "アカウントID"],
    ["中継のない配信", 404, "not found", "ai-failed", "この配信方法"],
    ["その他", 400, failure(3003, "bad input"), "ai-failed", "bad input"],
    ["想定外の応答", 200, { result: {} }, "ai-failed", "読み取れません"],
  ])("%s", async (_, status, body, code, message) => {
    await expect(setup(body, status).provider.generateImage(request, signal)).rejects.toMatchObject({
      code,
      message: expect.stringContaining(message),
    })
  })
})

test.each([
  [32, 32, 1024, 1024],
  [320, 180, 1360, 768],
  [16, 512, 256, 1920],
])("%d×%dの出力は%d×%d", (width, height, outputWidth, outputHeight) => {
  expect(outputSize({ width, height })).toEqual({ width: outputWidth, height: outputHeight })
})
