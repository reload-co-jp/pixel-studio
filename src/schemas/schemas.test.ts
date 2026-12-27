import { describe, expect, test } from "vitest"
import { createAsset } from "../domain/asset/asset"
import { createDefaultPalette, createDefaultStyle, createProject } from "../domain/project/project"
import { animationSchema } from "./animation"
import { assetSchema } from "./asset"
import { decodeDocument, encodeDocument } from "./document"
import { paletteSchema, projectSchema, styleSchema } from "./project"

const now = new Date("2026-01-02T03:04:05Z")
const encode = (value: unknown): Uint8Array => new TextEncoder().encode(JSON.stringify(value))
const project = createProject({ name: " RPG ", description: "" }, now)
const size = { width: 64, height: 32 }

describe("初期データ", () => {
  test("プロジェクトとスタイルがスキーマに一致する", () => {
    expect(projectSchema.parse(project).name).toBe("RPG")
    styleSchema.parse(createDefaultStyle())
    paletteSchema.parse(createDefaultPalette())
  })

  test.each(["character", "object", "background"] as const)("%s", (kind) => {
    const asset = createAsset({ kind, name: "素材", size }, now)
    expect(assetSchema.parse(asset)).toEqual(asset)
  })

  test("tileset", () => {
    const asset = createAsset({ kind: "tileset", name: "草原", size, tileSize: 16 }, now)
    expect(assetSchema.parse(asset)).toEqual(asset)
  })

  test("タイルサイズで割り切れない画像は理由を示して拒否する", () => {
    const input = { kind: "tileset", name: "草原", size: { width: 40, height: 32 }, tileSize: 16 } as const
    expect(() => createAsset(input, now)).toThrow("40×32")
  })
})

describe("tileset", () => {
  const tileset = createAsset({ kind: "tileset", name: "草原", size, tileSize: 16 }, now)
  const tile = (index: number) => ({
    index,
    category: "grass",
    connection: { scheme: "edge4", top: "grass", right: "grass", bottom: "water", left: "grass" },
    prompt: "",
    image: null,
    variants: [],
  })

  test("接続ルールを保持できる", () => {
    expect(assetSchema.safeParse({ ...tileset, tiles: [tile(0), tile(7)] }).success).toBe(true)
  })

  test.each([
    ["範囲外", [tile(8)]],
    ["重複", [tile(1), tile(1)]],
    ["未対応の接続方式", [{ ...tile(0), connection: { scheme: "unknown" } }]],
  ])("%sのタイルを拒否する", (_, tiles) => {
    expect(assetSchema.safeParse({ ...tileset, tiles }).success).toBe(false)
  })
})

describe("animation", () => {
  const animation = {
    schemaVersion: 1,
    id: "idle-1",
    createdAt: now.toISOString(),
    name: "Idle",
    action: "idle",
    description: "",
    fps: 8,
    loop: true,
    canvas: { width: 32, height: 32 },
    frames: [
      { image: "a/frame-001.png", variants: ["a/frame-001.png"], offsetX: 0, offsetY: -1 },
      { image: null, variants: [], offsetX: 0, offsetY: 0 },
    ],
  }

  test("正しい値を受け入れる", () => {
    expect(animationSchema.parse(animation)).toEqual(animation)
  })

  test.each([
    { fps: 0 },
    { frames: [] },
    { frames: [{ image: null, variants: ["../secret.png"], offsetX: 0, offsetY: 0 }] },
    { frames: [{ image: "a.png", variants: [], offsetX: 0, offsetY: 0 }] },
    { canvas: { width: 0, height: 32 } },
  ])("%j を拒否する", (invalid) => {
    expect(animationSchema.safeParse({ ...animation, ...invalid }).success).toBe(false)
  })
})

describe("decodeDocument", () => {
  const decode = (bytes: Uint8Array) => decodeDocument(projectSchema, bytes, "project.json")

  test("書き出した内容を読み戻せる", () => {
    expect(decode(encodeDocument(projectSchema, project, "project.json"))).toEqual(project)
  })

  test("壊れたJSON", () => {
    expect(() => decode(new TextEncoder().encode("{"))).toThrow(
      expect.objectContaining({ code: "invalid-data" }),
    )
  })

  test("不正な項目名をエラーに含める", () => {
    expect(() => decode(encode({ ...project, name: "" }))).toThrow(/name/)
  })

  test("新しいバージョンはアプリの更新を促す", () => {
    expect(() => decode(encode({ ...project, schemaVersion: 2 }))).toThrow(
      expect.objectContaining({ code: "unsupported-version" }),
    )
  })

  test("schemaVersionのないデータを拒否する", () => {
    const { schemaVersion: _, ...rest } = project
    expect(() => decode(encode(rest))).toThrow(/schemaVersion/)
  })

  test("不正な値は書き込み前に拒否する", () => {
    expect(() => encodeDocument(projectSchema, { ...project, id: "../x" }, "project.json")).toThrow(
      expect.objectContaining({ code: "invalid-data" }),
    )
  })
})
