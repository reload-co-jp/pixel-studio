import type { Size } from "../../domain/asset/asset"

/** ピクセルの大きさが揃うよう、拡大は整数倍、縮小は2の累乗分の1に限る。 */
export const ZOOM_LEVELS = [
  0.0625, 0.125, 0.25, 0.5, 1, 2, 3, 4, 6, 8, 12, 16, 24, 32, 48, 64,
] as const

/** 表示領域に収まる最大の倍率。 */
export const fitZoom = (image: Size, area: Size): number => {
  const limit = Math.min(area.width / image.width, area.height / image.height)
  return ZOOM_LEVELS.findLast((level) => level <= limit) ?? ZOOM_LEVELS[0]
}

/** 1段階変更した倍率。端ではundefinedを返す。 */
export const stepZoom = (zoom: number, direction: 1 | -1): number | undefined =>
  direction === 1
    ? ZOOM_LEVELS.find((level) => level > zoom)
    : ZOOM_LEVELS.findLast((level) => level < zoom)

/** 小さすぎるとグリッドが画像を覆い隠すため、この倍率以上でだけ表示する。 */
export const MIN_GRID_ZOOM = 4
