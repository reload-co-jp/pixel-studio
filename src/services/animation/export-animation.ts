import { SCHEMA_VERSION } from "../../schemas/common"
import { encodeDocument } from "../../schemas/document"
import { spriteSheetSchema } from "../../schemas/sprite-sheet"
import { encodeGif } from "../image/gif"
import { encodePng } from "../image/png"
import { resizeNearest } from "../image/resize"
import { buildSpriteSheet } from "../image/sprite-sheet"
import { composeFrame, type FrameSource } from "./compose"

export type AnimationExport = {
  name: string
  /** 拡張子を除いたファイル名。 */
  fileName: string
  fps: number
  loop: boolean
  frames: readonly FrameSource[]
}
export type ExportedFile = { name: string; mimeType: string; bytes: Uint8Array<ArrayBuffer> }

/** 小さなドット絵でも見やすいよう、整数倍に拡大したGIFを作る。 */
export const exportGif = (
  { fileName, fps, loop, frames }: AnimationExport,
  scale: number,
): ExportedFile[] => {
  const images = frames
    .map(composeFrame)
    .map((image) =>
      resizeNearest(image, { width: image.width * scale, height: image.height * scale }),
    )
  return [{ name: `${fileName}.gif`, mimeType: "image/gif", bytes: encodeGif(images, { fps, loop }) }]
}

/** 等倍のスプライトシートと、各フレームの位置を示すJSONを作る。 */
export const exportSpriteSheet = (
  { name, fileName, fps, loop, frames }: AnimationExport,
  columns: number,
): ExportedFile[] => {
  const sheet = buildSpriteSheet(frames.map(composeFrame), columns)
  const image = `${fileName}.png`
  const json = encodeDocument(
    spriteSheetSchema,
    {
      schemaVersion: SCHEMA_VERSION,
      name,
      image,
      size: { width: sheet.image.width, height: sheet.image.height },
      fps,
      loop,
      frames: sheet.frames.map((frame) => ({ ...frame, durationMs: 1000 / fps })),
    },
    `${fileName}.json`,
  )
  return [
    { name: image, mimeType: "image/png", bytes: encodePng(sheet.image) },
    { name: `${fileName}.json`, mimeType: "application/json", bytes: new Uint8Array(json) },
  ]
}
