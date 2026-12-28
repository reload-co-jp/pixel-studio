import type { ReferenceImage } from "../../domain/generation/generation"
import { decodePng, encodePng } from "../image/png"
import { readPngSize } from "../image/png-info"
import { enlarge } from "../image/resize"

/** 512px未満の画像だけを受け付けるProviderがあるため、それに収める。 */
const MAXIMUM_SIDE = 511

/** 小さなドット絵は、AIが細部を読み取れる大きさに拡大して送る。元の画像は変更しない。 */
export const enlargeReference = (reference: ReferenceImage): ReferenceImage => {
  if (reference.mimeType !== "image/png") return reference
  const { width, height } = readPngSize(reference.bytes)
  if (Math.max(width, height) * 2 > MAXIMUM_SIDE) return reference
  return { mimeType: "image/png", bytes: encodePng(enlarge(decodePng(reference.bytes), MAXIMUM_SIDE)) }
}
