import { describe, expect, test, vi } from "vitest"
import { ACTION_PRESETS, createAnimation } from "../../domain/animation/animation"
import { spriteSheetSchema } from "../../schemas/sprite-sheet"
import { AppError } from "../../shared/errors"
import { buildFramePrompt } from "../ai/prompt/build-frame-prompt"
import { createMockProvider } from "../ai/providers/mock"
import { encodeGif } from "../image/gif"
import { decodePng, encodePng } from "../image/png"
import { moveContent } from "../image/position"
import { resizeNearest } from "../image/resize"
import { createImage } from "../image/rgba-image"
import { buildSpriteSheet } from "../image/sprite-sheet"
import { fromText, toText } from "../image/testing"
import { findAlignment } from "./align"
import { checkFrames } from "./check-frames"
import { exportGif, exportSpriteSheet } from "./export-animation"
import { generateFrames } from "./generate-frames"
import { normalizeFrame } from "./normalize-frame"

const base = fromText(
  "........",
  "........",
  "...RR...",
  "...RR...",
  "..BBBB..",
  "...BB...",
  "...BB...",
  "........",
)
const source = (image: typeof base, offsetX = 0, offsetY = 0) => ({
  png: encodePng(image),
  offsetX,
  offsetY,
})
const move = (offsetX: number, offsetY: number) =>
  moveContent(base, { alignment: "none", offsetX, offsetY })
const now = new Date("2026-01-02T03:04:05Z")
const create = (frameCount = 4) =>
  createAnimation(
    { name: "待機", action: "idle", description: "", frameCount, fps: 4, loop: true },
    base,
    now,
  )
const context = { projectStyle: "", characterNotes: "", instruction: "", transparent: true }

describe("位置合わせ", () => {
  test("ずれを検出する", () => {
    expect(findAlignment(move(1, -2), base)).toEqual({ x: -1, y: 2 })
    expect(findAlignment(base, base)).toEqual({ x: 0, y: 0 })
  })

  test("重なりがなければ動かさない", () => {
    expect(findAlignment(createImage(8, 8), base)).toEqual({ x: 0, y: 0 })
  })
})

test("背景・にじんだ色・大きさ・位置の異なるフレームを、基準画像に揃える", () => {
  const moved = move(1, 1)
  const large = resizeNearest(moved, { width: 400, height: 400 })
  for (let offset = 0; offset < large.data.length; offset += 4) {
    if (large.data[offset + 3] === 0) large.data.set([240, 240, 240, 255], offset)
    else if (large.data[offset] === 255) large.data.set([244, 12, 9, 255], offset)
  }
  expect(toText(decodePng(normalizeFrame(encodePng(large), encodePng(base))))).toEqual(toText(base))
})

test("基準と異なるフレームを報告する", () => {
  const small = fromText(...Array.from({ length: 8 }, (_, y) => (y === 4 ? "...RR..." : "........")))
  const frames = [
    source(base),
    null,
    source(createImage(8, 8)),
    source(base, 3, 0),
    source(small),
    source(createImage(4, 4)),
  ]
  expect(checkFrames(encodePng(base), frames)).toEqual([
    [],
    [],
    ["empty"],
    ["edge"],
    ["scale"],
    ["canvas", "empty"],
  ])
})

describe("スプライトシート", () => {
  test("行ごとに並べ、位置を返す", () => {
    const { image, frames } = buildSpriteSheet(
      [fromText("RR"), fromText("GG"), fromText("BB")],
      2,
    )
    expect(toText(image)).toEqual(["RRGG", "BB.."])
    expect(frames[2]).toEqual({ x: 0, y: 1, width: 2, height: 1 })
  })

  test("大きさの違う画像と、空の一覧を拒否する", () => {
    expect(() => buildSpriteSheet([fromText("R"), fromText("RR")], 2)).toThrow("揃っていません")
    expect(() => buildSpriteSheet([], 1)).toThrow(AppError)
  })

  test("位置の調整を反映したPNGと、JSONを書き出す", () => {
    const data = {
      name: "待機",
      fileName: "hero",
      fps: 4,
      loop: true,
      frames: [source(fromText("R.")), source(fromText("R."), 1)],
    }
    const [png, json] = exportSpriteSheet(data, 2)
    expect(toText(decodePng(png?.bytes ?? new Uint8Array()))).toEqual(["R..R"])
    const info = spriteSheetSchema.parse(JSON.parse(new TextDecoder().decode(json?.bytes)))
    expect(info).toMatchObject({ image: "hero.png", size: { width: 4, height: 1 }, fps: 4 })
    expect(info.frames[1]).toEqual({ x: 2, y: 0, width: 2, height: 1, durationMs: 250 })
  })
})

describe("GIF", () => {
  /** 各フレームのGraphic Control Extensionから、表示時間（10ミリ秒単位）を読み取る。 */
  const readDelays = (gif: Uint8Array): number[] =>
    [...gif.keys()].flatMap((index) =>
      gif[index] === 0x21 && gif[index + 1] === 0xf9 && gif[index + 2] === 4
        ? [(gif[index + 4] ?? 0) | ((gif[index + 5] ?? 0) << 8)]
        : [],
    )
  const hasLoop = (gif: Uint8Array): boolean =>
    new TextDecoder("latin1").decode(gif).includes("NETSCAPE2.0")

  test("大きさ・枚数・時間・ループを書き込む", () => {
    const gif = encodeGif([base, move(1, 0), move(2, 0)], { fps: 12, loop: true })
    expect(new TextDecoder().decode(gif.subarray(0, 6))).toBe("GIF89a")
    expect([...gif.subarray(6, 10)]).toEqual([8, 0, 8, 0])
    expect(gif.at(-1)).toBe(0x3b)
    const delays = readDelays(gif)
    expect(delays).toHaveLength(3)
    expect(delays.reduce((sum, delay) => sum + delay, 0)).toBe(25)
    expect(hasLoop(gif)).toBe(true)
    expect(hasLoop(encodeGif([base], { fps: 12, loop: false }))).toBe(false)
  })

  test("整数倍に拡大する", () => {
    const data = { name: "a", fileName: "a", fps: 8, loop: true, frames: [source(base)] }
    expect([...(exportGif(data, 4)[0]?.bytes.subarray(6, 10) ?? [])]).toEqual([32, 0, 32, 0])
  })
})

describe("プロンプト", () => {
  test("フレームごとに異なるポーズと、維持する条件を伝える", () => {
    const prompts = [0, 1].map((index) => buildFramePrompt(create(), index, context))
    expect(prompts[0]).toContain(ACTION_PRESETS.idle.poses[0])
    expect(prompts[1]).toContain(ACTION_PRESETS.idle.poses[1])
    expect(prompts[1]).toContain("frame 2 of 4, 25%")
    expect(prompts[0]).toContain("same scale")
  })

  test("フレーム数を変えても、最後のポーズまで割り当てる", () => {
    const animation = create(8)
    expect(buildFramePrompt(animation, 0, context)).toContain(ACTION_PRESETS.idle.poses[0])
    expect(buildFramePrompt(animation, 7, context)).toContain(ACTION_PRESETS.idle.poses[3])
  })

  test("自由に指定した動作と、追加の指示を含む", () => {
    const animation = { ...create(), action: null, name: "踊る", description: "両手を振る" }
    const prompt = buildFramePrompt(animation, 0, {
      ...context,
      instruction: "左手を高く",
      transparent: false,
    })
    expect(prompt).toContain("踊る. 両手を振る")
    expect(prompt).toContain("左手を高く")
    expect(prompt).toContain("flat solid color")
    expect(prompt).not.toContain("Pose:")
  })
})

describe("フレーム生成", () => {
  const images = {
    normalizeFrame: async (png: Uint8Array, basePng: Uint8Array) => normalizeFrame(png, basePng),
  }
  const png = encodePng(base)

  test("成功したフレームを渡し、失敗した番号と理由を返す", async () => {
    const onFrame = vi.fn(async () => undefined)
    const result = await generateFrames({
      provider: createMockProvider([png, new AppError("ai-failed", "混雑"), png]),
      images,
      animation: create(),
      indexes: [0, 2, 3],
      basePng: png,
      context,
      signal: new AbortController().signal,
      onFrame,
    })
    expect(result).toEqual({ failed: [2], reasons: ["混雑"] })
    expect(onFrame.mock.calls.map(([index]: unknown[]) => index).toSorted()).toEqual([0, 3])
  })

  test("キャンセル後は新しいフレームを始めない", async () => {
    const controller = new AbortController()
    const provider = createMockProvider([png, png, png, png])
    const generateImage = vi.spyOn(provider, "generateImage")
    const result = await generateFrames({
      provider,
      images,
      animation: create(),
      indexes: [0, 1, 2, 3],
      basePng: png,
      context,
      signal: controller.signal,
      onFrame: async () => controller.abort(),
    })
    expect(result).toEqual({ failed: [], reasons: [] })
    expect(generateImage).toHaveBeenCalledTimes(3)
  })
})
