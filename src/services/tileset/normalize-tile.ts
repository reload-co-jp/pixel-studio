import type { TileSize } from "../../domain/asset/asset"
import { applyPalette, limitColors, parseHex } from "../image/palette"
import { decodePng, encodePng } from "../image/png"
import { resizeToCanvas } from "../image/resize"
import { hardenAlpha, removeBackground } from "../image/transparency"

const BACKGROUND_TOLERANCE = 32
const MAX_COLORS = 16

export type TileOptions = {
  tileSize: TileSize
  /** 装飾物のように、背景を透明にして単独で置くタイル。 */
  transparent: boolean
  palette: string[]
}

/** AIが描いた画像を、タイルサイズのドット絵にする。 */
export const normalizeTile = (
  png: Uint8Array,
  { tileSize, transparent, palette }: TileOptions,
): Uint8Array<ArrayBuffer> => {
  const source = decodePng(png)
  const image = hardenAlpha(
    resizeToCanvas(
      transparent ? removeBackground(source, BACKGROUND_TOLERANCE) : source,
      { width: tileSize, height: tileSize },
      { method: "dominant", fit: transparent ? "contain" : "cover" },
    ),
  )
  return encodePng(
    palette.length > 0
      ? applyPalette(image, palette.map(parseHex))
      : limitColors(image, MAX_COLORS),
  )
}
