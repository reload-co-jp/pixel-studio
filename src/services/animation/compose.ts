import { decodePng } from "../image/png"
import { placeOnCanvas, type RgbaImage } from "../image/rgba-image"

export type FrameSource = { png: Uint8Array; offsetX: number; offsetY: number }

/** 位置の調整を反映した、再生・書き出し用の画像。 */
export const composeFrame = ({ png, offsetX, offsetY }: FrameSource): RgbaImage => {
  const image = decodePng(png)
  return placeOnCanvas(image, image, offsetX, offsetY)
}
