import type { Size } from "../../domain/asset/asset"
import { type ImageReport, inspectImage } from "./inspect"
import { applyPalette, limitColors, parseHex } from "./palette"
import { decodePng, encodePng } from "./png"
import { type Alignment, moveContent } from "./position"
import { type ResizeFit, type ResizeMethod, resizeToCanvas } from "./resize"
import { hardenAlpha, removeBackground } from "./transparency"

export type ProcessOptions = {
  size: Size
  fit: ResizeFit
  method: ResizeMethod
  /** 背景色との差の許容値。nullなら背景を残す。 */
  backgroundTolerance: number | null
  colors:
    | { mode: "keep" }
    | { mode: "limit"; maximum: number }
    | { mode: "palette"; palette: string[] }
  alignment: Alignment
  offsetX: number
  offsetY: number
}

export type ProcessedImage = { png: Uint8Array<ArrayBuffer>; report: ImageReport }

/** AIが描いた画像や既存の素材を、ゲームで使えるドット絵に整える。 */
export const processImage = (png: Uint8Array, options: ProcessOptions): ProcessedImage => {
  let image = decodePng(png)
  // 背景との境目がはっきりしている元の解像度で、先に背景を取り除く。
  if (options.backgroundTolerance !== null) {
    image = removeBackground(image, options.backgroundTolerance)
  }
  image = hardenAlpha(resizeToCanvas(image, options.size, options))
  if (options.colors.mode === "limit") image = limitColors(image, options.colors.maximum)
  if (options.colors.mode === "palette") {
    image = applyPalette(image, options.colors.palette.map(parseHex))
  }
  image = moveContent(image, options)
  return { png: encodePng(image), report: inspectImage(image) }
}
