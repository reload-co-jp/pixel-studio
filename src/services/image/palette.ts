import { colorDistance, type Rgb, type RgbaImage } from "./rgba-image"

type WeightedColor = { color: Rgb; count: number }

const toKey = (r: number, g: number, b: number): number => (r << 16) | (g << 8) | b

/** 完全な透明を除いた、色ごとのピクセル数。 */
export const countColors = ({ data }: RgbaImage): WeightedColor[] => {
  const counts = new Map<number, number>()
  for (let offset = 0; offset < data.length; offset += 4) {
    if (data[offset + 3] === 0) continue
    const key = toKey(data[offset] ?? 0, data[offset + 1] ?? 0, data[offset + 2] ?? 0)
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  return Array.from(counts, ([key, count]) => ({
    color: [key >> 16, (key >> 8) & 255, key & 255],
    count,
  }))
}

export const parseHex = (hex: string): Rgb => {
  const value = Number.parseInt(hex.slice(1), 16)
  return [value >> 16, (value >> 8) & 255, value & 255]
}

export const toHex = ([r, g, b]: Rgb): string =>
  `#${toKey(r, g, b).toString(16).padStart(6, "0")}`

/** 各ピクセルを、パレット内の最も近い色に置き換える。アルファ値は変えない。 */
export const applyPalette = (image: RgbaImage, palette: readonly Rgb[]): RgbaImage => {
  const data = new Uint8Array(image.data)
  const [first] = palette
  if (!first) return image
  const cache = new Map<number, Rgb>()
  for (let offset = 0; offset < data.length; offset += 4) {
    if (data[offset + 3] === 0) continue
    const r = data[offset] ?? 0
    const g = data[offset + 1] ?? 0
    const b = data[offset + 2] ?? 0
    const key = toKey(r, g, b)
    let nearest = cache.get(key)
    if (!nearest) {
      let shortest = Infinity
      nearest = first
      for (const color of palette) {
        const distance = colorDistance(r, g, b, ...color)
        if (distance < shortest) {
          shortest = distance
          nearest = color
        }
      }
      cache.set(key, nearest)
    }
    data.set(nearest, offset)
  }
  return { ...image, data }
}

type Channel = 0 | 1 | 2
type Box = { items: WeightedColor[]; mean: Rgb; channel: Channel; error: number }

/** 色の集まりの平均色と、最もばらつきの大きいチャンネルを求める。 */
const createBox = (items: WeightedColor[]): Box => {
  const total = items.reduce((sum, { count }) => sum + count, 0)
  const average = (channel: Channel): number =>
    items.reduce((sum, { color, count }) => sum + color[channel] * count, 0) / total
  const mean: Rgb = [average(0), average(1), average(2)]
  const channels = ([0, 1, 2] as const).map((channel) => ({
    channel,
    error: items.reduce(
      (sum, { color, count }) => sum + (color[channel] - mean[channel]) ** 2 * count,
      0,
    ),
  }))
  return { items, mean, ...channels.reduce((a, b) => (b.error > a.error ? b : a)) }
}

/** 分けた後の2つの平均が最も離れる位置で二分し、似ていない色が混ざるのを防ぐ。 */
const splitBox = ({ items, mean, channel }: Box): [Box, Box] => {
  const sorted = items.toSorted((a, b) => a.color[channel] - b.color[channel])
  const total = sorted.reduce((sum, { count }) => sum + count, 0)
  const totalValue = mean[channel] * total
  let count = 0
  let value = 0
  let best = 1
  let widest = -1
  sorted.slice(0, -1).forEach((item, index) => {
    count += item.count
    value += item.color[channel] * item.count
    const gap = value / count - (totalValue - value) / (total - count)
    const separation = count * (total - count) * gap * gap
    if (separation > widest) {
      widest = separation
      best = index + 1
    }
  })
  return [createBox(sorted.slice(0, best)), createBox(sorted.slice(best))]
}

/** ばらつきの大きい色の集まりから順に二分し、それぞれの平均を代表色にする。 */
export const extractPalette = (image: RgbaImage, maximum: number): Rgb[] => {
  const colors = countColors(image)
  if (colors.length <= maximum) return colors.map(({ color }) => color)
  const boxes = [createBox(colors)]
  while (boxes.length < maximum) {
    const target = boxes.reduce((a, b) => (b.error > a.error ? b : a))
    if (target.error === 0) break
    boxes.splice(boxes.indexOf(target), 1, ...splitBox(target))
  }
  return boxes.map(({ mean: [r, g, b] }) => [Math.round(r), Math.round(g), Math.round(b)])
}

export const limitColors = (image: RgbaImage, maximum: number): RgbaImage =>
  applyPalette(image, extractPalette(image, maximum))
