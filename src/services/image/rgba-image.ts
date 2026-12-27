import type { Size } from "../../domain/asset/asset"

/** 画像処理の共通形式。dataはRGBA各8ビットの行優先で、長さはwidth×height×4。 */
export type RgbaImage = Size & { data: Uint8Array }
export type Rgb = readonly [red: number, green: number, blue: number]

/** これ以上のアルファ値を不透明とみなす。 */
export const OPAQUE_THRESHOLD = 128

export const createImage = (width: number, height: number): RgbaImage => ({
  width,
  height,
  data: new Uint8Array(width * height * 4),
})

/** 見た目の重みを付けた色の差（redmean）。大小の比較にだけ使う。 */
export const colorDistance = (
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number,
): number => {
  const mean = (r1 + r2) / 2
  const r = r1 - r2
  const g = g1 - g2
  const b = b1 - b2
  return (2 + mean / 256) * r * r + 4 * g * g + (2 + (255 - mean) / 256) * b * b
}

/** 画像を指定サイズのキャンバスに置く。はみ出した部分は切り落とし、余白は透明にする。 */
export const placeOnCanvas = (
  image: RgbaImage,
  { width, height }: Size,
  left: number,
  top: number,
): RgbaImage => {
  const canvas = createImage(width, height)
  const startX = Math.max(0, left)
  const endX = Math.min(width, left + image.width)
  if (startX >= endX) return canvas
  for (let y = Math.max(0, top); y < Math.min(height, top + image.height); y++) {
    const from = ((y - top) * image.width + startX - left) * 4
    canvas.data.set(
      image.data.subarray(from, from + (endX - startX) * 4),
      (y * width + startX) * 4,
    )
  }
  return canvas
}

export const crop = (image: RgbaImage, area: Size & { x: number; y: number }): RgbaImage =>
  placeOnCanvas(image, area, -area.x, -area.y)
