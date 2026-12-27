import type { Size } from "../../domain/asset/asset"
import { countColors } from "./palette"
import { findBounds } from "./position"
import type { RgbaImage } from "./rgba-image"

export type ImageReport = {
  size: Size
  colorCount: number
  /** アルファ値が0でも255でもないピクセルの数。 */
  translucentPixels: number
  hasTransparency: boolean
  isEmpty: boolean
  /** 描かれている部分がキャンバスの端に接している。途中で切れている可能性がある。 */
  touchesEdge: boolean
}

export const inspectImage = (image: RgbaImage): ImageReport => {
  const { width, height, data } = image
  let translucentPixels = 0
  let hasTransparency = false
  for (let offset = 3; offset < data.length; offset += 4) {
    const alpha = data[offset] ?? 0
    if (alpha < 255) hasTransparency = true
    if (alpha > 0 && alpha < 255) translucentPixels++
  }
  const bounds = findBounds(image)
  return {
    size: { width, height },
    colorCount: countColors(image).length,
    translucentPixels,
    hasTransparency,
    isEmpty: bounds === undefined,
    touchesEdge:
      bounds !== undefined &&
      (bounds.x === 0 ||
        bounds.y === 0 ||
        bounds.x + bounds.width === width ||
        bounds.y + bounds.height === height),
  }
}
