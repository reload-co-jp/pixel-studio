import { z } from "zod"

export const TILE_SIZES = [16, 32, 64] as const
export const TILE_CATEGORIES = [
  "ground",
  "grass",
  "dirt",
  "stone",
  "water",
  "wall",
  "building",
  "road",
  "decoration",
] as const

const terrainSchema = z.string().min(1).max(100)

/**
 * タイルの接続ルール。辺ごとの地形名が一致するタイル同士を接続できる。
 * Wang TilesやBlob 47に対応するときは、schemeの異なる要素をこのunionに追加する。
 */
const connectionSchema = z.discriminatedUnion("scheme", [
  z.object({
    scheme: z.literal("edge4"),
    top: terrainSchema,
    right: terrainSchema,
    bottom: terrainSchema,
    left: terrainSchema,
  }),
])

const tileSchema = z.object({
  /** アトラス左上を0とする行優先の番号。 */
  index: z.int().min(0),
  category: z.enum(TILE_CATEGORIES),
  connection: connectionSchema.nullable(),
})

export const tilesetFields = {
  tileSize: z.literal(TILE_SIZES),
  /** 情報を設定済みのタイルだけを持つ。 */
  tiles: z.array(tileSchema),
}
