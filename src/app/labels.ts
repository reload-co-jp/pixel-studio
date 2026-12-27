import type { AssetKind } from "../domain/asset/asset"
import type { TileCategory } from "../domain/tileset/tileset"

export const ASSET_KIND_LABELS: Record<AssetKind, string> = {
  character: "キャラクター",
  object: "オブジェクト",
  background: "背景",
  tileset: "タイルセット",
}

export const TILE_CATEGORY_LABELS: Record<TileCategory, string> = {
  ground: "地面",
  grass: "草",
  dirt: "土",
  stone: "石",
  water: "水",
  wall: "壁",
  building: "建物",
  road: "道路",
  decoration: "装飾物",
}

const dateFormat = new Intl.DateTimeFormat("ja-JP", { dateStyle: "medium", timeStyle: "short" })

export const formatDate = (iso: string): string => dateFormat.format(new Date(iso))
