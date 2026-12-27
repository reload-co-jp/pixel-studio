import { applyPalette, extractPalette } from "../image/palette"
import { decodePng, encodePng } from "../image/png"
import { resizeToCanvas } from "../image/resize"
import { hardenAlpha, removeBackground } from "../image/transparency"
import { alignToReference } from "./align"

const BACKGROUND_TOLERANCE = 32
const MAX_COLORS = 256

/** AIが描いたフレームを、基準画像と同じキャンバスサイズ・配色・位置に揃える。 */
export const normalizeFrame = (
  framePng: Uint8Array,
  basePng: Uint8Array,
): Uint8Array<ArrayBuffer> => {
  const base = decodePng(basePng)
  const frame = removeBackground(decodePng(framePng), BACKGROUND_TOLERANCE)
  const resized = hardenAlpha(resizeToCanvas(frame, base, { method: "dominant", fit: "contain" }))
  const colored = applyPalette(resized, extractPalette(base, MAX_COLORS))
  return encodePng(alignToReference(colored, base))
}
