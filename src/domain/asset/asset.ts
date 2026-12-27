import type { z } from "zod"
import type { assetSchema } from "../../schemas/asset"
import { SCHEMA_VERSION } from "../../schemas/common"
import type { TILE_SIZES } from "../../schemas/tileset"
import { AppError } from "../../shared/errors"
import { createId } from "../../shared/id"

export type Asset = z.infer<typeof assetSchema>
export type AssetKind = Asset["kind"]
export type TileSize = (typeof TILE_SIZES)[number]
export type Size = Asset["size"]

export const ASSET_KINDS = ["character", "object", "background", "tileset"] as const satisfies
  readonly AssetKind[]

/** 素材の種類ごとの保存場所。directoryはプロジェクトルートからの相対パス。 */
export const ASSET_LAYOUT: Record<AssetKind, { directory: string; json: string; image: string }> = {
  character: { directory: "characters", json: "character.json", image: "base.png" },
  object: { directory: "objects", json: "object.json", image: "image.png" },
  background: { directory: "backgrounds", json: "background.json", image: "image.png" },
  tileset: { directory: "tilesets", json: "tileset.json", image: "tileset.png" },
}

export const assetDirectory = (kind: AssetKind, id: string): string =>
  `${ASSET_LAYOUT[kind].directory}/${id}`

/** 生成に引き継ぐ、キャラクター固有の情報。 */
export type CharacterTraits = Pick<
  Extract<Asset, { kind: "character" }>,
  "appearance" | "palette" | "stylePrompt"
>

export type CharacterInput = CharacterTraits & { description: string }

export type AssetInput = { name: string; description?: string; size: Size } & (
  | ({ kind: "character" } & Partial<CharacterTraits>)
  | { kind: "object" | "background" }
  | { kind: "tileset"; tileSize: TileSize }
)

export const createAsset = (input: AssetInput, now: Date): Asset => {
  const id = createId(input.kind)
  const base = {
    schemaVersion: SCHEMA_VERSION,
    id,
    name: input.name.trim(),
    description: input.description ?? "",
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    image: `${assetDirectory(input.kind, id)}/${ASSET_LAYOUT[input.kind].image}`,
    size: input.size,
  } as const
  switch (input.kind) {
    case "character":
      return {
        ...base,
        kind: "character",
        appearance: input.appearance ?? "",
        palette: input.palette ?? [],
        stylePrompt: input.stylePrompt ?? "",
      }
    case "object":
      return { ...base, kind: "object" }
    case "background":
      return { ...base, kind: "background" }
    case "tileset": {
      const { tileSize, size } = input
      if (size.width % tileSize !== 0 || size.height % tileSize !== 0) {
        throw new AppError(
          "invalid-image",
          `画像サイズ（${size.width}×${size.height}）が${tileSize}pxのタイルで割り切れません。`,
        )
      }
      return { ...base, kind: "tileset", tileSize, tiles: [] }
    }
  }
}
