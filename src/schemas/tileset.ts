import { z } from "zod"
import { nameSchema, relativePathSchema, schemaVersion, sizeSchema } from "./common"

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

export const MAX_TILES_PER_SIDE = 16

const terrainSchema = z.string().min(1).max(100)

/**
 * タイルの接続ルール。辺ごとの地形名が一致するタイル同士を接続できる。
 * Wang TilesやBlob 47に対応するときは、schemeの異なる要素をこのunionに追加する。
 */
export const connectionSchema = z.discriminatedUnion("scheme", [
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
  /** 隣のタイルとつながないタイルではnull。 */
  connection: connectionSchema.nullable(),
  /** 生成に使った説明。取り込んだ画像では空になる。 */
  prompt: z.string().max(4000),
  /** アトラスに使っている画像。nullなら、取り込んだアトラスの画像をそのまま使っている。 */
  image: relativePathSchema.nullable(),
  /** 再生成する前の画像も含む、このマスのすべての画像。 */
  variants: z.array(relativePathSchema),
})

export const tilesetFields = {
  tileSize: z.literal(TILE_SIZES),
  /** 情報を設定済みのタイルだけを持つ。 */
  tiles: z.array(tileSchema),
}

/** 書き出すタイルセットの情報。特定のゲームエンジンに依存しない。 */
export const tilesetExportSchema = z.object({
  schemaVersion,
  name: nameSchema,
  /** 同じフォルダーにあるPNGのファイル名。 */
  image: z.string().min(1),
  size: sizeSchema,
  tileSize: z.literal(TILE_SIZES),
  columns: z.int().min(1),
  rows: z.int().min(1),
  tiles: z.array(
    z.object({
      index: z.int().min(0),
      x: z.int().min(0),
      y: z.int().min(0),
      category: z.enum(TILE_CATEGORIES),
      connection: connectionSchema.nullable(),
    }),
  ),
})
