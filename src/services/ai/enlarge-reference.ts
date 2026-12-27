import type { ReferenceImage } from "../../domain/generation/generation"
import { decodePng, encodePng } from "../image/png"
import { readPngSize } from "../image/png-info"
import { enlarge } from "../image/resize"

const MINIMUM_SIDE = 512

/** 小さなドット絵は、AIが細部を読み取れる大きさに拡大して送る。元の画像は変更しない。 */
export const enlargeReference = (reference: ReferenceImage): ReferenceImage => {
  if (reference.mimeType !== "image/png") return reference
  const { width, height } = readPngSize(reference.bytes)
  if (Math.max(width, height) >= MINIMUM_SIDE) return reference
  return { mimeType: "image/png", bytes: encodePng(enlarge(decodePng(reference.bytes), MINIMUM_SIDE)) }
}
