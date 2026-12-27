import { z } from "zod"
import {
  colorSchema,
  descriptionSchema,
  idSchema,
  nameSchema,
  relativePathSchema,
  schemaVersion,
  sizeSchema,
  timestampSchema,
} from "./common"
import { tilesetFields } from "./tileset"

const assetFields = {
  schemaVersion,
  id: idSchema,
  name: nameSchema,
  description: descriptionSchema,
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
  /** プロジェクトルートからの相対パス。 */
  image: relativePathSchema,
  /** imageのピクセルサイズ。キャラクターではキャンバスサイズを兼ねる。 */
  size: sizeSchema,
}

/** characters/<id>/character.json */
export const characterSchema = z.object({
  ...assetFields,
  kind: z.literal("character"),
  appearance: z.string().max(4000),
  palette: z.array(colorSchema).max(256),
  stylePrompt: z.string().max(4000),
  /** animations/配下のディレクトリ名。表示順を表す。 */
  animations: z.array(idSchema),
})

/** objects/<id>/object.json */
export const objectSchema = z.object({ ...assetFields, kind: z.literal("object") })

/** backgrounds/<id>/background.json */
export const backgroundSchema = z.object({ ...assetFields, kind: z.literal("background") })

/** tilesets/<id>/tileset.json */
export const tilesetSchema = z
  .object({ ...assetFields, kind: z.literal("tileset"), ...tilesetFields })
  .refine(
    ({ size, tileSize }) => size.width % tileSize === 0 && size.height % tileSize === 0,
    "画像サイズがタイルサイズの倍数ではありません",
  )
  .refine(
    ({ size, tileSize, tiles }) => {
      const count = (size.width / tileSize) * (size.height / tileSize)
      return (
        tiles.every(({ index }) => index < count) &&
        new Set(tiles.map(({ index }) => index)).size === tiles.length
      )
    },
    "タイル番号が範囲外、または重複しています",
  )

export const assetSchema = z.discriminatedUnion("kind", [
  characterSchema,
  objectSchema,
  backgroundSchema,
  tilesetSchema,
])
