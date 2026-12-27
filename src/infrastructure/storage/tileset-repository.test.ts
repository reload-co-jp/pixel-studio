import "fake-indexeddb/auto"
import { beforeEach, expect, test } from "vitest"
import { uniformConnection } from "../../domain/tileset/tileset"
import { decodePng, encodePng } from "../../services/image/png"
import { createImage } from "../../services/image/rgba-image"
import { addRow, getTile, putTile } from "../../services/tileset/atlas"
import { createIndexedDbStorage } from "./indexeddb-storage"
import { createProjectRepository, type ProjectRepository } from "./project-repository"
import {
  createTilesetRepository,
  type TilesetKey,
  type TilesetRepository,
} from "./tileset-repository"

const images = {
  putTile: async (atlas: Uint8Array, png: Uint8Array, index: number, tileSize: number) =>
    putTile(atlas, png, index, tileSize),
  addRow: async (atlas: Uint8Array, tileSize: number) => addRow(atlas, tileSize),
}
const solid = (value: number, side = 16): Uint8Array<ArrayBuffer> => {
  const image = createImage(side, side)
  image.data.fill(255)
  for (let offset = 0; offset < image.data.length; offset += 4) image.data[offset] = value
  return encodePng(image)
}
const info = {
  category: "grass",
  connection: uniformConnection("grass"),
  prompt: "草原",
} as const

let database = 0
let projects: ProjectRepository
let tilesets: TilesetRepository
let key: TilesetKey

const create = async (atlas: Uint8Array): Promise<TilesetKey> => {
  const { id: projectId } = await projects.create({ name: "RPG", description: "" })
  const size = { width: 32, height: 32 }
  const input = { kind: "tileset", name: "草原", size, tileSize: 16 } as const
  return { projectId, id: (await projects.addAsset(projectId, input, atlas)).id }
}
/** アトラスの各マスの赤の値。透明なマスはnull。 */
const cells = async (): Promise<(number | null)[]> => {
  const { tileset, atlas } = await tilesets.load(key)
  const image = decodePng(atlas)
  const count = (tileset.size.width * tileset.size.height) / 16 ** 2
  return Array.from({ length: count }, (_, index) => {
    const { data } = getTile(image, 16, index)
    return data[3] === 0 ? null : (data[0] ?? null)
  })
}

beforeEach(async () => {
  const storage = createIndexedDbStorage(`tileset-${database++}`)
  projects = createProjectRepository(storage)
  tilesets = createTilesetRepository(storage, images)
  key = await create(encodePng(createImage(32, 32)))
})

test("同時に届いたタイルを、すべてアトラスに反映する", async () => {
  await Promise.all([3, 0, 2].map((index) => tilesets.addTileImage(key, index, solid(index), info)))
  expect(await cells()).toEqual([0, null, 2, 3])
  const { tileset } = await tilesets.load(key)
  expect(tileset.tiles.map(({ index }) => index)).toEqual([0, 2, 3])
  expect(tileset.tiles[0]).toMatchObject(info)
})

test("再生成しても前の画像を残し、選び直せる", async () => {
  await tilesets.addTileImage(key, 1, solid(10), info)
  const { tileset } = await tilesets.addTileImage(key, 1, solid(20), info)
  const [first, second] = tileset.tiles[0]?.variants ?? []
  expect(tileset.tiles[0]?.image).toBe(second)
  expect(await cells()).toEqual([null, 20, null, null])
  await tilesets.selectTileImage(key, 1, first ?? "")
  expect(await cells()).toEqual([null, 10, null, null])
  await expect(tilesets.selectTileImage(key, 1, "other.png")).rejects.toMatchObject({
    code: "not-found",
  })
})

test("取り込んだアトラスのタイルも、置き換える前の画像を残す", async () => {
  key = await create(solid(50, 32))
  const { tileset } = await tilesets.addTileImage(key, 0, solid(60), info)
  const [original] = tileset.tiles[0]?.variants ?? []
  expect(tileset.tiles[0]?.variants).toHaveLength(2)
  await tilesets.selectTileImage(key, 0, original ?? "")
  expect(await cells()).toEqual([50, 50, 50, 50])
})

test("接続ルールだけを変えられる", async () => {
  await tilesets.addTileImage(key, 0, solid(1), info)
  const connection = { ...uniformConnection("grass"), top: "water" }
  const { tileset } = await tilesets.updateTile(key, 0, { category: "water", connection })
  expect(tileset.tiles[0]).toMatchObject({ category: "water", connection, prompt: "草原" })
  expect(tileset.tiles[0]?.image).not.toBeNull()
  expect(await cells()).toEqual([1, null, null, null])
})

test("行を加えてもタイルを保ち、範囲外のマスは拒否する", async () => {
  await tilesets.addTileImage(key, 3, solid(9), info)
  await expect(tilesets.addTileImage(key, 4, solid(8), info)).rejects.toMatchObject({
    code: "not-found",
  })
  await tilesets.addRow(key)
  await tilesets.addTileImage(key, 4, solid(8), info)
  expect(await cells()).toEqual([null, null, null, 9, 8, null])
  const { assets } = await projects.load(key.projectId)
  expect(assets[0]?.size).toEqual({ width: 32, height: 48 })
})
