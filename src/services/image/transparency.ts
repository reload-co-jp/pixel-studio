import { OPAQUE_THRESHOLD, type Rgb, type RgbaImage } from "./rgba-image"

const borderPixels = ({ width, height }: RgbaImage): number[] => {
  const pixels: number[] = []
  for (let x = 0; x < width; x++) pixels.push(x, (height - 1) * width + x)
  for (let y = 1; y < height - 1; y++) pixels.push(y * width, y * width + width - 1)
  return pixels
}

/** 外周で最も多い色。外周の半分以上がすでに透明なら、背景はないものとしてundefinedを返す。 */
export const detectBackground = (image: RgbaImage): Rgb | undefined => {
  const { data } = image
  const border = borderPixels(image)
  const groups = new Map<number, { count: number; r: number; g: number; b: number }>()
  let transparent = 0
  for (const pixel of border) {
    const offset = pixel * 4
    const [r = 0, g = 0, b = 0, a = 0] = data.subarray(offset, offset + 4)
    if (a < OPAQUE_THRESHOLD) {
      transparent++
      continue
    }
    // わずかな色むらを同じ背景として数える。
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4)
    const group = groups.get(key) ?? { count: 0, r: 0, g: 0, b: 0 }
    group.count++
    group.r += r
    group.g += g
    group.b += b
    groups.set(key, group)
  }
  if (transparent * 2 >= border.length) return undefined
  const [largest] = [...groups.values()].toSorted((a, b) => b.count - a.count)
  return (
    largest && [largest.r / largest.count, largest.g / largest.count, largest.b / largest.count]
  )
}

/**
 * 外周からつながる背景色を透明にする。キャラクターの内側にある同じ色は残す。
 * toleranceは、背景色との差として許す各チャンネルの最大値。
 */
export const removeBackground = (image: RgbaImage, tolerance: number): RgbaImage => {
  const background = detectBackground(image)
  if (!background) return image
  const { width, height } = image
  const data = new Uint8Array(image.data)
  const [r, g, b] = background
  const visited = new Uint8Array(width * height)
  const stack: number[] = []

  const visit = (pixel: number): void => {
    if (visited[pixel]) return
    visited[pixel] = 1
    const offset = pixel * 4
    const matches =
      (data[offset + 3] ?? 0) < OPAQUE_THRESHOLD ||
      (Math.abs((data[offset] ?? 0) - r) <= tolerance &&
        Math.abs((data[offset + 1] ?? 0) - g) <= tolerance &&
        Math.abs((data[offset + 2] ?? 0) - b) <= tolerance)
    if (!matches) return
    data.fill(0, offset, offset + 4)
    stack.push(pixel)
  }

  borderPixels(image).forEach(visit)
  for (let pixel = stack.pop(); pixel !== undefined; pixel = stack.pop()) {
    const x = pixel % width
    if (x > 0) visit(pixel - 1)
    if (x < width - 1) visit(pixel + 1)
    if (pixel >= width) visit(pixel - width)
    if (pixel < width * (height - 1)) visit(pixel + width)
  }
  return { width, height, data }
}

/** 半透明をなくし、各ピクセルを完全な透明か不透明のどちらかにする。 */
export const hardenAlpha = ({ width, height, data: source }: RgbaImage): RgbaImage => {
  const data = new Uint8Array(source)
  for (let offset = 0; offset < data.length; offset += 4) {
    if ((data[offset + 3] ?? 0) < OPAQUE_THRESHOLD) data.fill(0, offset, offset + 4)
    else data[offset + 3] = 255
  }
  return { width, height, data }
}
