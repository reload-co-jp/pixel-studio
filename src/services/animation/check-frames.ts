import { inspectImage } from "../image/inspect"
import { decodePng } from "../image/png"
import { findBounds } from "../image/position"
import { composeFrame, type FrameSource } from "./compose"

/** canvas：サイズ違い、empty：何もない、edge：端に接している、scale：高さが基準と大きく違う。 */
export type FrameWarning = "canvas" | "empty" | "edge" | "scale"

const MIN_HEIGHT_RATIO = 0.75
const MAX_HEIGHT_RATIO = 1.25

/** 各フレームのキャンバスサイズと、キャラクターの大きさ・位置を基準画像と比べる。 */
export const checkFrames = (
  basePng: Uint8Array,
  frames: readonly (FrameSource | null)[],
): FrameWarning[][] => {
  const base = decodePng(basePng)
  const baseHeight = findBounds(base)?.height
  const baseTouchesEdge = inspectImage(base).touchesEdge
  return frames.map((frame) => {
    if (!frame) return []
    const image = composeFrame(frame)
    const warnings: FrameWarning[] = []
    if (image.width !== base.width || image.height !== base.height) warnings.push("canvas")
    const bounds = findBounds(image)
    if (!bounds) return [...warnings, "empty"]
    if (inspectImage(image).touchesEdge && !baseTouchesEdge) warnings.push("edge")
    const ratio = bounds.height / (baseHeight ?? bounds.height)
    if (ratio < MIN_HEIGHT_RATIO || ratio > MAX_HEIGHT_RATIO) warnings.push("scale")
    return warnings
  })
}
