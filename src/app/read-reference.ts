import { REFERENCE_MIME_TYPES, type ReferenceImage } from "../domain/generation/generation"
import { AppError } from "../shared/errors"

const MAX_BYTES = 10 * 1024 * 1024

export const readReference = async (file: File): Promise<ReferenceImage> => {
  const mimeType = REFERENCE_MIME_TYPES.find((type) => type === file.type)
  if (!mimeType) {
    throw new AppError("invalid-image", `${file.name} はPNG・JPEG・WebPではありません。`)
  }
  if (file.size > MAX_BYTES) {
    throw new AppError("invalid-image", `${file.name} が大きすぎます。10MBまでにしてください。`)
  }
  try {
    const bitmap = await createImageBitmap(file)
    bitmap.close()
  } catch (cause) {
    throw new AppError("invalid-image", `${file.name} を展開できません。ファイルが壊れています。`, {
      cause,
    })
  }
  return { mimeType, bytes: new Uint8Array(await file.arrayBuffer()) }
}
