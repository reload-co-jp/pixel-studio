import { AppError } from "../../shared/errors"
import { createImage, type RgbaImage } from "./rgba-image"

export type SheetFrame = { x: number; y: number; width: number; height: number }

const MAX_SHEET_SIDE = 8192

/** 同じ大きさの画像を、左上から行ごとに並べる。 */
export const buildSpriteSheet = (
  frames: readonly RgbaImage[],
  columns: number,
): { image: RgbaImage; frames: SheetFrame[] } => {
  const [first] = frames
  if (!first) throw new AppError("invalid-image", "並べる画像がありません。")
  const { width, height } = first
  if (frames.some((frame) => frame.width !== width || frame.height !== height)) {
    throw new AppError("invalid-image", "フレームのキャンバスサイズが揃っていません。")
  }
  const used = Math.min(Math.max(1, columns), frames.length)
  const sheetWidth = width * used
  const sheetHeight = height * Math.ceil(frames.length / used)
  if (sheetWidth > MAX_SHEET_SIDE || sheetHeight > MAX_SHEET_SIDE) {
    throw new AppError("invalid-image", `シートが大きすぎます。${MAX_SHEET_SIDE}px以内にしてください。`)
  }
  const image = createImage(sheetWidth, sheetHeight)
  const areas = frames.map((frame, index): SheetFrame => {
    const x = (index % used) * width
    const y = Math.floor(index / used) * height
    for (let row = 0; row < height; row++) {
      image.data.set(
        frame.data.subarray(row * width * 4, (row + 1) * width * 4),
        ((y + row) * sheetWidth + x) * 4,
      )
    }
    return { x, y, width, height }
  })
  return { image, frames: areas }
}
