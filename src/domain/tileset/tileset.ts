import type { z } from "zod"
import type { connectionSchema } from "../../schemas/tileset"
import { type Asset, assetDirectory } from "../asset/asset"

export type Tileset = Extract<Asset, { kind: "tileset" }>
export type Tile = Tileset["tiles"][number]
export type TileCategory = Tile["category"]
export type TileConnection = z.infer<typeof connectionSchema>
export type TileInfo = Pick<Tile, "category" | "connection" | "prompt">

export const SIDES = ["top", "right", "bottom", "left"] as const
export type Side = (typeof SIDES)[number]
export const OPPOSITE_SIDES: Record<Side, Side> = {
  top: "bottom",
  right: "left",
  bottom: "top",
  left: "right",
}

export const tilesetGrid = ({ size, tileSize }: Pick<Tileset, "size" | "tileSize">) => ({
  columns: size.width / tileSize,
  rows: size.height / tileSize,
})

/** 四辺とも同じ地形につながる接続ルール。 */
export const uniformConnection = (terrain: string): TileConnection => ({
  scheme: "edge4",
  top: terrain,
  right: terrain,
  bottom: terrain,
  left: terrain,
})

/** 装飾物は単独で置くものとして、接続しない。 */
export const defaultConnection = (category: TileCategory): TileConnection | null =>
  category === "decoration" ? null : uniformConnection(category)

/** tileのside側にotherを置けるか。 */
export const canConnect = (tile: Tile, side: Side, other: Tile): boolean =>
  tile.connection !== null &&
  other.connection !== null &&
  tile.connection[side] === other.connection[OPPOSITE_SIDES[side]]

export const tileImagePath = (tilesetId: string, index: number, variant: number): string =>
  `${assetDirectory("tileset", tilesetId)}/tiles/tile-${String(index).padStart(3, "0")}-${variant + 1}.png`
