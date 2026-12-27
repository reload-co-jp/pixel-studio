import { describe, expect, test, vi } from "vitest"
import { createAsset } from "../../domain/asset/asset"
import {
  canConnect,
  type Tile,
  type TileCategory,
  uniformConnection,
} from "../../domain/tileset/tileset"
import { tilesetExportSchema } from "../../schemas/tileset"
import { AppError } from "../../shared/errors"
import { createMockProvider } from "../ai/providers/mock"
import { buildTilePrompt } from "../ai/prompt/build-tile-prompt"
import { decodePng, encodePng } from "../image/png"
import { createImage, type RgbaImage } from "../image/rgba-image"
import { fromText, toText } from "../image/testing"
import { addRow, putTile, replaceTile, splitTiles } from "./atlas"
import { exportTileset } from "./export-tileset"
import { generateTiles } from "./generate-tiles"
import { checkSeam, inspectTileset, seamsOfSide } from "./inspect-tileset"
import { normalizeTile } from "./normalize-tile"

const paint = (
  size: number,
  color: (x: number, y: number) => readonly [number, number, number],
): RgbaImage => {
  const image = createImage(size, size)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) image.data.set([...color(x, y), 255], (y * size + x) * 4)
  }
  return image
}
const grass = paint(16, (x, y) => ((x * 7 + y * 5) % 4 === 0 ? [60, 140, 50] : [80, 170, 70]))
const water = paint(16, () => [40, 90, 200])
/** 左が草、右が水。 */
const shore = paint(16, (x, y) => (x < 8 ? [80, 170, 70] : y < 0 ? [0, 0, 0] : [40, 90, 200]))

const tile = (
  index: number,
  category: TileCategory,
  connection: Tile["connection"] = uniformConnection(category),
): Tile => ({ index, category, connection, prompt: "", image: null, variants: [] })

const toAtlas = (tiles: readonly RgbaImage[], columns = tiles.length): Uint8Array => {
  const empty = createImage(columns * 16, Math.ceil(tiles.length / columns) * 16)
  return encodePng(tiles.reduce((atlas, image, index) => replaceTile(atlas, index, image), empty))
}

describe("アトラス", () => {
  const atlas = fromText("RRGG", "RRGG", "BB..", "BB..")

  test("行ごとに分割し、同じ位置へ戻せる", () => {
    const tiles = splitTiles(atlas, 2)
    expect(tiles.map(toText)).toEqual([
      ["RR", "RR"],
      ["GG", "GG"],
      ["BB", "BB"],
      ["..", ".."],
    ])
    const joined = tiles.reduce(
      (image, part, index) => replaceTile(image, index, part),
      createImage(4, 4),
    )
    expect(joined).toEqual(atlas)
  })

  test("割り切れない画像を拒否する", () => {
    expect(() => splitTiles(atlas, 3)).toThrow("割り切れません")
  })

  test("置き換える前の画像を返し、透明部分も置き換える", () => {
    const next = fromText("W.", ".W")
    const { atlas: replaced, previous } = putTile(encodePng(atlas), encodePng(next), 1, 2)
    expect(toText(decodePng(replaced))).toEqual(["RRW.", "RR.W", "BB..", "BB.."])
    expect(previous && toText(decodePng(previous))).toEqual(["GG", "GG"])
    expect(putTile(encodePng(atlas), encodePng(next), 3, 2).previous).toBeNull()
    expect(() => putTile(encodePng(atlas), encodePng(atlas), 0, 2)).toThrow(AppError)
  })

  test("行を加えても、既存のタイルの位置は変わらない", () => {
    expect(toText(decodePng(addRow(encodePng(atlas), 2)))).toEqual([
      ...toText(atlas),
      "....",
      "....",
    ])
  })
})

describe("接続ルール", () => {
  const edge: Tile = tile(2, "grass", { ...uniformConnection("grass"), right: "water" })

  test("向かい合う辺の地形が同じときだけつながる", () => {
    expect(canConnect(tile(0, "grass"), "right", edge)).toBe(true)
    expect(canConnect(edge, "right", tile(0, "grass"))).toBe(false)
    expect(canConnect(edge, "right", tile(1, "water"))).toBe(true)
    expect(canConnect(tile(0, "decoration", null), "right", edge)).toBe(false)
  })

  test("境目が目立つ組み合わせだけを報告する", () => {
    const good = inspectTileset(toAtlas([grass, water, shore]), 16, [
      tile(0, "grass"),
      tile(1, "water"),
      // 上下は、同じ地形どうしでつながる境界用の名前にする。
      tile(2, "grass", {
        scheme: "edge4",
        left: "grass",
        right: "water",
        top: "shore",
        bottom: "shore",
      }),
    ])
    expect(good).toEqual({ emptyTiles: [], gapTiles: [], seams: [] })

    // 左右とも草という誤ったルールでは、右側の水が草とつながらない。
    const { seams } = inspectTileset(toAtlas([grass, shore]), 16, [
      tile(0, "grass"),
      tile(1, "grass"),
    ])
    expect(seams).toContainEqual(expect.objectContaining({ index: 1, side: "right", other: 0 }))
    expect(seams.some(({ index, other }) => index === 0 && other === 0)).toBe(false)
    expect(seamsOfSide(seams, 0, "left").map(({ index }) => index)).toEqual([1])
  })

  test("単色のタイルどうしの、わずかな色の差は許す", () => {
    const similar = paint(16, () => [45, 95, 205])
    expect(checkSeam(water, similar, "right").visible).toBe(false)
    expect(checkSeam(water, grass, "bottom").visible).toBe(true)
  })

  test("空きマスと、つなぐのに透明な部分のあるタイルを報告する", () => {
    const hole = { ...water, data: new Uint8Array(water.data) }
    hole.data[8 * 16 * 4 + 35] = 0
    const report = inspectTileset(toAtlas([hole, createImage(16, 16), hole]), 16, [
      tile(0, "water"),
      tile(2, "decoration", null),
    ])
    expect(report).toEqual({ emptyTiles: [1], gapTiles: [0], seams: [] })
  })
})

describe("タイルの整形", () => {
  const large = paint(320, (x) => (Math.floor(x / 20) % 2 === 0 ? [81, 169, 72] : [39, 91, 199]))

  test("全体をタイルサイズに縮小し、パレットに合わせる", () => {
    const options = { tileSize: 16 as const, transparent: false, palette: ["#50aa46", "#285ac8"] }
    const result = decodePng(normalizeTile(encodePng(large), options))
    expect([result.width, result.height]).toEqual([16, 16])
    expect([...result.data.subarray(0, 8)]).toEqual([80, 170, 70, 255, 40, 90, 200, 255])
  })

  test("装飾物では、縁につながる背景を透明にする", () => {
    const object = paint(160, (x, y) =>
      x >= 40 && x < 120 && y >= 40 && y < 120 ? [200, 30, 30] : [250, 250, 250],
    )
    const options = { tileSize: 16 as const, transparent: true, palette: [] }
    const { data } = decodePng(normalizeTile(encodePng(object), options))
    expect(data[3]).toBe(0)
    expect(data[(8 * 16 + 8) * 4 + 3]).toBe(255)
  })
})

describe("タイル生成", () => {
  const context = {
    tileSize: 16,
    projectStyle: "",
    palette: ["#112233"],
    instruction: "明るく",
    referenceCount: 1,
    neighborCount: 2,
  }

  test("接続ルールに応じた指示を作る", () => {
    const seamless = buildTilePrompt(tile(0, "grass"), context)
    expect(seamless).toContain("seamless")
    expect(seamless).toContain("#112233")
    expect(seamless).toContain("明るく")
    expect(seamless).toContain("first 1 attached")
    expect(seamless).toContain("last 2 attached")
    const connection = { ...uniformConnection("grass"), right: "water" }
    expect(buildTilePrompt(tile(0, "grass", connection), context)).toContain("right edge is water")
    const object = buildTilePrompt(tile(0, "decoration", null), context)
    expect(object).toContain("transparent")
    expect(object).not.toContain("seamless")
  })

  test("参考画像を優先して枚数の上限に収め、失敗した番号を返す", async () => {
    const png = encodePng(grass)
    const provider = createMockProvider([png, new AppError("ai-failed", "混雑"), png])
    const generateImage = vi.spyOn(provider, "generateImage")
    const onTile = vi.fn(async (_index: number) => undefined)
    const result = await generateTiles({
      provider,
      images: { normalizeTile: async (bytes, options) => normalizeTile(bytes, options) },
      tileSize: 16,
      info: tile(0, "grass"),
      indexes: [3, 4, 5],
      palette: [],
      projectStyle: "",
      instruction: "",
      references: [{ mimeType: "image/png", bytes: png }],
      neighbors: Array.from({ length: 40 }, () => png),
      signal: new AbortController().signal,
      onTile,
    })
    expect(result).toEqual({ failed: [4], reasons: ["混雑"] })
    expect(onTile.mock.calls.map(([index]) => index).toSorted()).toEqual([3, 5])
    const request = generateImage.mock.calls[0]?.[0]
    expect(request?.transparent).toBe(false)
    expect(request?.references.length).toBeLessThan(40)
  })
})

test("タイルの位置と接続ルールをJSONに書き出す", () => {
  const base = createAsset(
    { kind: "tileset", name: "草原", size: { width: 32, height: 32 }, tileSize: 16 },
    new Date("2026-01-02T03:04:05Z"),
  )
  if (base.kind !== "tileset") throw new Error("unexpected kind")
  const [png, json] = exportTileset(
    { ...base, tiles: [{ ...tile(3, "water"), prompt: "秘密の指示" }] },
    encodePng(createImage(32, 32)),
    "field",
  )
  const text = new TextDecoder().decode(json?.bytes)
  expect(tilesetExportSchema.parse(JSON.parse(text))).toMatchObject({
    image: png?.name,
    tileSize: 16,
    columns: 2,
    rows: 2,
    tiles: [{ index: 3, x: 16, y: 16, category: "water", connection: uniformConnection("water") }],
  })
  expect(text).not.toContain("秘密の指示")
})
