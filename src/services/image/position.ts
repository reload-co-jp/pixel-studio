import type { Size } from "../../domain/asset/asset"
import { placeOnCanvas, type RgbaImage } from "./rgba-image"

export type Bounds = Size & { x: number; y: number }
/** bottomは、足元をキャンバスの下端に合わせる。 */
export type Alignment = "none" | "center" | "bottom"

/** 透明でないピクセルをすべて含む範囲。何も描かれていなければundefinedを返す。 */
export const findBounds = ({ width, height, data }: RgbaImage): Bounds | undefined => {
  let left = width
  let right = -1
  let top = height
  let bottom = -1
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] === 0) continue
      left = Math.min(left, x)
      right = Math.max(right, x)
      top = Math.min(top, y)
      bottom = y
    }
  }
  return bottom < 0
    ? undefined
    : { x: left, y: top, width: right - left + 1, height: bottom - top + 1 }
}

/** キャンバスサイズを変えずに、描かれている部分を1ピクセル単位で動かす。 */
export const moveContent = (
  image: RgbaImage,
  { alignment, offsetX, offsetY }: { alignment: Alignment; offsetX: number; offsetY: number },
): RgbaImage => {
  const bounds = alignment === "none" ? undefined : findBounds(image)
  const left = bounds ? Math.floor((image.width - bounds.width) / 2) - bounds.x : 0
  const free = bounds ? image.height - bounds.height : 0
  const top = bounds ? (alignment === "bottom" ? free : Math.floor(free / 2)) - bounds.y : 0
  return placeOnCanvas(image, image, left + offsetX, top + offsetY)
}
