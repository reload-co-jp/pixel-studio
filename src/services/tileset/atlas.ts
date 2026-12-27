import { AppError } from "../../shared/errors"
import { findBounds } from "../image/position"
import { decodePng, encodePng } from "../image/png"
import { crop, placeOnCanvas, type RgbaImage } from "../image/rgba-image"

export const getTile = (atlas: RgbaImage, tileSize: number, index: number): RgbaImage => {
  const columns = atlas.width / tileSize
  return crop(atlas, {
    x: (index % columns) * tileSize,
    y: Math.floor(index / columns) * tileSize,
    width: tileSize,
    height: tileSize,
  })
}

/** 左上から行ごとに、すべてのタイルを切り出す。 */
export const splitTiles = (atlas: RgbaImage, tileSize: number): RgbaImage[] => {
  if (atlas.width % tileSize !== 0 || atlas.height % tileSize !== 0) {
    throw new AppError(
      "invalid-image",
      `画像サイズ（${atlas.width}×${atlas.height}）が${tileSize}pxのタイルで割り切れません。`,
    )
  }
  const count = (atlas.width / tileSize) * (atlas.height / tileSize)
  return Array.from({ length: count }, (_, index) => getTile(atlas, tileSize, index))
}

/** 透明部分も含めて、1マスを置き換える。 */
export const replaceTile = (atlas: RgbaImage, index: number, tile: RgbaImage): RgbaImage => {
  const { width: tileSize } = tile
  const columns = atlas.width / tileSize
  const data = new Uint8Array(atlas.data)
  const left = (index % columns) * tileSize
  const top = Math.floor(index / columns) * tileSize
  for (let row = 0; row < tileSize; row++) {
    data.set(
      tile.data.subarray(row * tileSize * 4, (row + 1) * tileSize * 4),
      ((top + row) * atlas.width + left) * 4,
    )
  }
  return { ...atlas, data }
}

/** アトラスの1マスを置き換える。previousは置き換える前の画像で、空だった場合はnull。 */
export const putTile = (
  atlasPng: Uint8Array,
  tilePng: Uint8Array,
  index: number,
  tileSize: number,
): { atlas: Uint8Array<ArrayBuffer>; previous: Uint8Array<ArrayBuffer> | null } => {
  const atlas = decodePng(atlasPng)
  const tile = decodePng(tilePng)
  if (tile.width !== tileSize || tile.height !== tileSize) {
    throw new AppError("invalid-image", "画像の大きさがタイルサイズと一致しません。")
  }
  const previous = getTile(atlas, tileSize, index)
  return {
    atlas: encodePng(replaceTile(atlas, index, tile)),
    previous: findBounds(previous) ? encodePng(previous) : null,
  }
}

/** 既存のタイル番号を変えずに、下に空の行を加える。 */
export const addRow = (atlasPng: Uint8Array, tileSize: number): Uint8Array<ArrayBuffer> => {
  const atlas = decodePng(atlasPng)
  const size = { width: atlas.width, height: atlas.height + tileSize }
  return encodePng(placeOnCanvas(atlas, size, 0, 0))
}
