import { GIFEncoder } from "gifenc"
import { AppError } from "../../shared/errors"
import { applyPalette, extractPalette } from "./palette"
import { OPAQUE_THRESHOLD, type RgbaImage } from "./rgba-image"

const TRANSPARENT_INDEX = 0
const MAX_COLORS = 255 // 256色のうち1色を透明に使う

/** 全フレームで共通の配色を使い、フレームごとに色が変わって見えるのを防ぐ。 */
export const encodeGif = (
  frames: readonly RgbaImage[],
  { fps, loop }: { fps: number; loop: boolean },
): Uint8Array<ArrayBuffer> => {
  const [first] = frames
  if (!first) throw new AppError("invalid-image", "GIFにする画像がありません。")
  const { width, height } = first
  if (frames.some((frame) => frame.width !== width || frame.height !== height)) {
    throw new AppError("invalid-image", "フレームのキャンバスサイズが揃っていません。")
  }

  const combined = new Uint8Array(width * height * 4 * frames.length)
  frames.forEach(({ data }, index) => combined.set(data, index * data.length))
  const colors = extractPalette(
    { width, height: height * frames.length, data: combined },
    MAX_COLORS,
  )
  const indexes = new Map(colors.map(([r, g, b], index) => [(r << 16) | (g << 8) | b, index + 1]))
  const palette = [[0, 0, 0], ...colors.map((color) => [...color])]

  const encoder = GIFEncoder()
  let elapsed = 0
  frames.forEach((frame, position) => {
    const { data } = applyPalette(frame, colors)
    const pixels = new Uint8Array(width * height)
    for (let pixel = 0; pixel < pixels.length; pixel++) {
      const offset = pixel * 4
      const key =
        ((data[offset] ?? 0) << 16) | ((data[offset + 1] ?? 0) << 8) | (data[offset + 2] ?? 0)
      pixels[pixel] =
        (data[offset + 3] ?? 0) < OPAQUE_THRESHOLD
          ? TRANSPARENT_INDEX
          : (indexes.get(key) ?? TRANSPARENT_INDEX)
    }
    // GIFの時間は10ミリ秒単位なので、累計の誤差が増えないように割り振る。
    const next = Math.round(((position + 1) * 100) / fps)
    encoder.writeFrame(pixels, width, height, {
      ...(position === 0 && { palette, repeat: loop ? 0 : -1 }),
      transparent: true,
      transparentIndex: TRANSPARENT_INDEX,
      dispose: 2,
      delay: (next - elapsed) * 10,
    })
    elapsed = next
  })
  encoder.finish()
  return new Uint8Array(encoder.bytes())
}
