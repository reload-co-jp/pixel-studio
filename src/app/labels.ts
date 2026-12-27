import type { AssetKind } from "../domain/asset/asset"

export const ASSET_KIND_LABELS: Record<AssetKind, string> = {
  character: "キャラクター",
  object: "オブジェクト",
  background: "背景",
  tileset: "タイルセット",
}

const dateFormat = new Intl.DateTimeFormat("ja-JP", { dateStyle: "medium", timeStyle: "short" })

export const formatDate = (iso: string): string => dateFormat.format(new Date(iso))
