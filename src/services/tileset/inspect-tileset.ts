import { canConnect, OPPOSITE_SIDES, type Side, type Tile } from "../../domain/tileset/tileset"
import { decodePng } from "../image/png"
import { findBounds } from "../image/position"
import { colorDistance, type RgbaImage } from "../image/rgba-image"
import { splitTiles } from "./atlas"

/** 接続ルールではつながるのに、境目が目立つ組み合わせ。indexのside側にotherを置いた場合を表す。 */
export type SeamProblem = {
  index: number
  other: number
  side: Extract<Side, "right" | "bottom">
  /** 境目での色の差の平均。大きいほど目立つ。 */
  difference: number
}

export type TilesetReport = {
  /** 何も描かれていないマスの番号。 */
  emptyTiles: number[]
  /** 接続するのに透明部分があり、隙間が見えるタイルの番号。 */
  gapTiles: number[]
  seams: SeamProblem[]
}

/** 模様として許す色の差。タイル内部の隣り合う列（行）の差に対する倍率と、固定の余裕。 */
const TEXTURE_RATIO = 1.5
const MARGIN = 40

const pixelDifference = (a: RgbaImage, from: number, b: RgbaImage, to: number): number => {
  const alphaA = a.data[from + 3] ?? 0
  const alphaB = b.data[to + 3] ?? 0
  if (alphaA === 0 && alphaB === 0) return 0
  if (alphaA === 0 || alphaB === 0) return 255
  return Math.sqrt(
    colorDistance(
      a.data[from] ?? 0,
      a.data[from + 1] ?? 0,
      a.data[from + 2] ?? 0,
      b.data[to] ?? 0,
      b.data[to + 1] ?? 0,
      b.data[to + 2] ?? 0,
    ),
  )
}

/** aのlineA列目とbのlineB列目（verticalなら行）を並べたときの、色の差の平均。 */
const lineDifference = (
  a: RgbaImage,
  lineA: number,
  b: RgbaImage,
  lineB: number,
  vertical: boolean,
): number => {
  const size = a.width
  let total = 0
  for (let position = 0; position < size; position++) {
    const from = vertical ? lineA * size + position : position * size + lineA
    const to = vertical ? lineB * size + position : position * size + lineB
    total += pixelDifference(a, from * 4, b, to * 4)
  }
  return total / size
}

const textureDifference = (tile: RgbaImage, vertical: boolean): number => {
  let total = 0
  for (let line = 1; line < tile.width; line++) {
    total += lineDifference(tile, line - 1, tile, line, vertical)
  }
  return total / (tile.width - 1)
}

/** 境目の差が、タイル内部の模様の差と比べて大きいかを調べる。 */
export const checkSeam = (
  tile: RgbaImage,
  other: RgbaImage,
  side: SeamProblem["side"],
): { difference: number; visible: boolean } => {
  const vertical = side === "bottom"
  const difference = lineDifference(tile, tile.width - 1, other, 0, vertical)
  const texture = (textureDifference(tile, vertical) + textureDifference(other, vertical)) / 2
  return { difference, visible: difference > texture * TEXTURE_RATIO + MARGIN }
}

const hasTransparentPixel = ({ data }: RgbaImage): boolean => {
  for (let offset = 3; offset < data.length; offset += 4) if ((data[offset] ?? 0) < 255) return true
  return false
}

/** 接続できるすべての組み合わせについて、境界を検査する。 */
export const inspectTileset = (
  atlasPng: Uint8Array,
  tileSize: number,
  tiles: readonly Tile[],
): TilesetReport => {
  const images = splitTiles(decodePng(atlasPng), tileSize)
  const empty = new Set(images.flatMap((image, index) => (findBounds(image) ? [] : [index])))
  const connected = tiles.flatMap((tile) => {
    const image = images[tile.index]
    return image && tile.connection && !empty.has(tile.index) ? [{ tile, image }] : []
  })
  const seams: SeamProblem[] = []
  for (const { tile, image } of connected) {
    for (const { tile: other, image: otherImage } of connected) {
      for (const side of ["right", "bottom"] as const) {
        if (!canConnect(tile, side, other)) continue
        const { difference, visible } = checkSeam(image, otherImage, side)
        if (visible) seams.push({ index: tile.index, other: other.index, side, difference })
      }
    }
  }
  return {
    emptyTiles: [...empty],
    gapTiles: connected
      .filter(({ image }) => hasTransparentPixel(image))
      .map(({ tile }) => tile.index),
    seams: seams.toSorted((a, b) => b.difference - a.difference),
  }
}

/** 指定したタイルの、指定した辺に関係する問題。 */
export const seamsOfSide = (
  seams: readonly SeamProblem[],
  index: number,
  side: Side,
): SeamProblem[] =>
  side === "right" || side === "bottom"
    ? seams.filter((seam) => seam.index === index && seam.side === side)
    : seams.filter((seam) => seam.other === index && seam.side === OPPOSITE_SIDES[side])
