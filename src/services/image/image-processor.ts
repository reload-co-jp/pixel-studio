import { checkFrames } from "../animation/check-frames"
import { exportGif, exportSpriteSheet } from "../animation/export-animation"
import { normalizeFrame } from "../animation/normalize-frame"
import { packArchive, unpackArchive } from "../archive/archive"
import { addRow, putTile } from "../tileset/atlas"
import { inspectTileset } from "../tileset/inspect-tileset"
import { normalizeTile } from "../tileset/normalize-tile"
import { processImage } from "./process-image"

/** 時間のかかる画像処理と、画像をまとめたZIPの処理。引数と戻り値は、Workerとの間で受け渡せる値に限る。 */
export const IMAGE_TASKS = {
  processImage,
  normalizeFrame,
  checkFrames,
  exportGif,
  exportSpriteSheet,
  normalizeTile,
  putTile,
  addRow,
  inspectTileset,
  packArchive,
  unpackArchive,
}

/** UIスレッドを止めずに画像処理を行う窓口。最後の引数でキャンセルできる。 */
export type ImageProcessor = {
  [Name in keyof typeof IMAGE_TASKS]: (
    ...args: [...Parameters<(typeof IMAGE_TASKS)[Name]>, signal: AbortSignal]
  ) => Promise<ReturnType<(typeof IMAGE_TASKS)[Name]>>
}
