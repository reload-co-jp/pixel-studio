import type { Size } from "../../domain/asset/asset"
import { createImage, OPAQUE_THRESHOLD, placeOnCanvas, type RgbaImage } from "./rgba-image"

/** 最近傍補間。各マスの中心にあるピクセルをそのまま使う。 */
export const resizeNearest = (image: RgbaImage, { width, height }: Size): RgbaImage => {
  const result = createImage(width, height)
  for (let y = 0; y < height; y++) {
    const sourceY = Math.floor(((y + 0.5) * image.height) / height)
    for (let x = 0; x < width; x++) {
      const sourceX = Math.floor(((x + 0.5) * image.width) / width)
      const from = (sourceY * image.width + sourceX) * 4
      result.data.set(image.data.subarray(from, from + 4), (y * width + x) * 4)
    }
  }
  return result
}

/**
 * 1マスに入るピクセルのうち、最も多い色を採用する縮小。
 * AIが描いた「大きなドット」の境目がずれていても、にじんだ境界色を拾いにくい。
 * 拡大する場合は最近傍補間と同じになる。
 */
export const resizeDominant = (image: RgbaImage, size: Size): RgbaImage => {
  const { width, height } = size
  if (width >= image.width || height >= image.height) return resizeNearest(image, size)
  const result = createImage(width, height)
  // 各チャンネル上位4ビットでまとめた色ごとの、個数とRGBの合計。
  const counts = new Uint32Array(4096)
  const sums = new Float64Array(4096 * 3)
  const used: number[] = []

  for (let y = 0; y < height; y++) {
    const top = Math.floor((y * image.height) / height)
    const bottom = Math.floor(((y + 1) * image.height) / height)
    for (let x = 0; x < width; x++) {
      const left = Math.floor((x * image.width) / width)
      const right = Math.floor(((x + 1) * image.width) / width)
      let opaque = 0
      let best = 0
      for (let sourceY = top; sourceY < bottom; sourceY++) {
        for (let sourceX = left; sourceX < right; sourceX++) {
          const offset = (sourceY * image.width + sourceX) * 4
          if ((image.data[offset + 3] ?? 0) < OPAQUE_THRESHOLD) continue
          opaque++
          const r = image.data[offset] ?? 0
          const g = image.data[offset + 1] ?? 0
          const b = image.data[offset + 2] ?? 0
          const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4)
          const count = (counts[key] ?? 0) + 1
          if (count === 1) used.push(key)
          counts[key] = count
          sums[key * 3] = (sums[key * 3] ?? 0) + r
          sums[key * 3 + 1] = (sums[key * 3 + 1] ?? 0) + g
          sums[key * 3 + 2] = (sums[key * 3 + 2] ?? 0) + b
          if (count > (counts[best] ?? 0)) best = key
        }
      }
      if (opaque * 2 >= (bottom - top) * (right - left)) {
        const count = counts[best] ?? 1
        const offset = (y * width + x) * 4
        for (let channel = 0; channel < 3; channel++) {
          result.data[offset + channel] = Math.round((sums[best * 3 + channel] ?? 0) / count)
        }
        result.data[offset + 3] = 255
      }
      for (const key of used) {
        counts[key] = 0
        sums.fill(0, key * 3, key * 3 + 3)
      }
      used.length = 0
    }
  }
  return result
}

export const RESIZE_METHODS = { dominant: resizeDominant, nearest: resizeNearest }
export type ResizeMethod = keyof typeof RESIZE_METHODS
/** contain：全体を収めて余白を透明にする。cover：隙間なく埋めてはみ出しを切り落とす。 */
export type ResizeFit = "contain" | "cover"

/** 縦横比を保ってリサイズし、必ず指定したキャンバスサイズにする。 */
export const resizeToCanvas = (
  image: RgbaImage,
  size: Size,
  { method, fit }: { method: ResizeMethod; fit: ResizeFit },
): RgbaImage => {
  const ratios = [size.width / image.width, size.height / image.height]
  const scale = fit === "contain" ? Math.min(...ratios) : Math.max(...ratios)
  const scaled = {
    width: Math.max(1, Math.round(image.width * scale)),
    height: Math.max(1, Math.round(image.height * scale)),
  }
  return placeOnCanvas(
    RESIZE_METHODS[method](image, scaled),
    size,
    Math.floor((size.width - scaled.width) / 2),
    Math.floor((size.height - scaled.height) / 2),
  )
}

/** AIが細部を読み取れるよう、小さなドット絵を、長辺が収まる範囲で整数倍に拡大する。 */
export const enlarge = (image: RgbaImage, maximumSide: number): RgbaImage => {
  const factor = Math.floor(maximumSide / Math.max(image.width, image.height))
  return factor <= 1
    ? image
    : resizeNearest(image, { width: image.width * factor, height: image.height * factor })
}
