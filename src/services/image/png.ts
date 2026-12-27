import { decode, type DecodedPng, encode } from "fast-png"
import { AppError } from "../../shared/errors"
import { readPngSize } from "./png-info"
import { createImage, type RgbaImage } from "./rgba-image"

/** 1行ごとにバイト境界へ詰められた、8ビット以下の値を取り出す。 */
const createReader = ({ width, channels, depth, data }: DecodedPng) => {
  if (depth >= 8) {
    return (x: number, y: number, channel: number): number =>
      data[(y * width + x) * channels + channel] ?? 0
  }
  const rowBytes = Math.ceil((width * depth) / 8)
  const mask = (1 << depth) - 1
  return (x: number, y: number): number => {
    const bit = x * depth
    const byte = data[y * rowBytes + (bit >> 3)] ?? 0
    return (byte >> (8 - depth - (bit & 7))) & mask
  }
}

const toRgba = (png: DecodedPng): RgbaImage => {
  const { width, height, channels, depth, palette, transparency } = png
  const image = createImage(width, height)
  const read = createReader(png)
  const scale = 255 / (2 ** depth - 1)
  let offset = 0
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (palette) {
        const index = read(x, y, 0)
        const [r = 0, g = 0, b = 0, a = 255] = palette[index] ?? []
        image.data.set([r, g, b, a], offset)
      } else {
        const gray = channels < 3
        const r = read(x, y, 0)
        const g = gray ? r : read(x, y, 1)
        const b = gray ? r : read(x, y, 2)
        const hasAlpha = channels === 2 || channels === 4
        // アルファを持たない形式では、特定の1色を透明として指定できる。
        const keyed =
          !hasAlpha &&
          transparency !== undefined &&
          r === transparency[0] &&
          (gray || (g === transparency[1] && b === transparency[2]))
        image.data[offset] = Math.round(r * scale)
        image.data[offset + 1] = Math.round(g * scale)
        image.data[offset + 2] = Math.round(b * scale)
        image.data[offset + 3] = hasAlpha
          ? Math.round(read(x, y, channels - 1) * scale)
          : keyed
            ? 0
            : 255
      }
      offset += 4
    }
  }
  return image
}

export const decodePng = (bytes: Uint8Array): RgbaImage => {
  readPngSize(bytes) // 展開する前に、形式と大きさの上限を確認する。
  try {
    return toRgba(decode(bytes))
  } catch (cause) {
    throw new AppError("invalid-image", "画像を展開できません。ファイルが壊れています。", { cause })
  }
}

export const encodePng = ({ width, height, data }: RgbaImage): Uint8Array<ArrayBuffer> =>
  new Uint8Array(encode({ width, height, data, depth: 8, channels: 4 }))
