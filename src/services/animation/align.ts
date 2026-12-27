import { placeOnCanvas, type RgbaImage } from "../image/rgba-image"

const MAX_SHIFT = 16
/** 大きな画像では、この辺の長さに相当する間隔で間引いて比べる。 */
const SAMPLE_SIDE = 128

/** 基準画像と最もよく重なるよう、ずらす量を求める。同じ程度に重なるなら動かさない側を選ぶ。 */
export const findAlignment = (
  image: RgbaImage,
  reference: RgbaImage,
): { x: number; y: number } => {
  const { width, height } = reference
  const range = Math.min(MAX_SHIFT, Math.floor(Math.min(width, height) / 4))
  const step = Math.max(1, Math.ceil(Math.max(width, height) / SAMPLE_SIDE))
  let best = { x: 0, y: 0 }
  let highest = -Infinity

  for (let shiftY = -range; shiftY <= range; shiftY++) {
    for (let shiftX = -range; shiftX <= range; shiftX++) {
      let score = -(Math.abs(shiftX) + Math.abs(shiftY)) / 100
      for (let y = 0; y < height; y += step) {
        const sourceY = y - shiftY
        if (sourceY < 0 || sourceY >= height) continue
        for (let x = 0; x < width; x += step) {
          const to = (y * width + x) * 4
          if (reference.data[to + 3] === 0) continue
          const sourceX = x - shiftX
          if (sourceX < 0 || sourceX >= width) continue
          const from = (sourceY * width + sourceX) * 4
          if (image.data[from + 3] === 0) continue
          const sameColor =
            image.data[from] === reference.data[to] &&
            image.data[from + 1] === reference.data[to + 1] &&
            image.data[from + 2] === reference.data[to + 2]
          score += sameColor ? 3 : 1
        }
      }
      if (score > highest) {
        highest = score
        best = { x: shiftX, y: shiftY }
      }
    }
  }
  return best
}

export const alignToReference = (image: RgbaImage, reference: RgbaImage): RgbaImage => {
  const { x, y } = findAlignment(image, reference)
  return placeOnCanvas(image, image, x, y)
}
