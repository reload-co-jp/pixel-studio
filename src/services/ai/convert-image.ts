import type { Size } from "../../domain/asset/asset"
import type { ReferenceImage } from "../../domain/generation/generation"
import { AppError } from "../../shared/errors"

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47]

const drawPng = async (
  source: Blob,
  { maximumSide, background }: { maximumSide?: number; background?: string },
): Promise<Uint8Array<ArrayBuffer>> => {
  const bitmap = await createImageBitmap(source)
  try {
    const { width, height } = bitmap
    const scale = maximumSide ? Math.min(1, maximumSide / Math.max(width, height)) : 1
    const size: Size = {
      width: Math.max(1, Math.round(width * scale)),
      height: Math.max(1, Math.round(height * scale)),
    }
    const canvas = Object.assign(document.createElement("canvas"), size)
    const context = canvas.getContext("2d")
    if (!context) throw new Error("2d context is unavailable")
    if (background) {
      context.fillStyle = background
      context.fillRect(0, 0, size.width, size.height)
    }
    context.imageSmoothingQuality = "high"
    context.drawImage(bitmap, 0, 0, size.width, size.height)
    const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"))
    if (!png) throw new Error("failed to encode PNG")
    return new Uint8Array(await png.arrayBuffer())
  } finally {
    bitmap.close()
  }
}

/** Providerが受け付ける形式に画像を変換する。ブラウザの機能を使うため、テストでは差し替える。 */
export type ImageConverter = {
  /** PNG以外の画像をPNGにする。 */
  toPng(bytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>>
  /** 長辺を収め、透明部分を白で塗ったPNGにする。 */
  toOpaquePng(image: ReferenceImage, maximumSide: number): Promise<Uint8Array<ArrayBuffer>>
}

export const browserImageConverter: ImageConverter = {
  async toPng(bytes) {
    if (PNG_SIGNATURE.every((value, index) => bytes[index] === value)) return bytes
    try {
      return await drawPng(new Blob([bytes]), {})
    } catch (cause) {
      throw new AppError("ai-failed", "生成された画像を読み取れませんでした。", { cause })
    }
  },
  async toOpaquePng({ mimeType, bytes }, maximumSide) {
    try {
      return await drawPng(new Blob([bytes], { type: mimeType }), {
        maximumSide,
        background: "#ffffff",
      })
    } catch (cause) {
      throw new AppError("ai-failed", "参考画像を読み取れませんでした。", { cause })
    }
  },
}
