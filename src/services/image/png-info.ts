import { MAX_IMAGE_SIDE } from "../../schemas/common"
import { AppError } from "../../shared/errors"

const SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
const IHDR = [0x49, 0x48, 0x44, 0x52]

/** PNGのヘッダーから画像サイズを読み取る。画素データは展開しない。 */
export const readPngSize = (bytes: Uint8Array): { width: number; height: number } => {
  const isPng =
    bytes.length >= 33 &&
    SIGNATURE.every((value, index) => bytes[index] === value) &&
    IHDR.every((value, index) => bytes[12 + index] === value)
  if (!isPng) {
    throw new AppError("invalid-image", "PNG画像ではないか、ファイルが壊れています。")
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const width = view.getUint32(16)
  const height = view.getUint32(20)
  if (width < 1 || height < 1 || width > MAX_IMAGE_SIDE || height > MAX_IMAGE_SIDE) {
    throw new AppError(
      "invalid-image",
      `画像サイズは1〜${MAX_IMAGE_SIDE}pxにしてください（${width}×${height}）。`,
    )
  }
  return { width, height }
}
