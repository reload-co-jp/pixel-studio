import { createImage, type RgbaImage } from "./rgba-image"

const COLORS: Record<string, readonly number[]> = {
  ".": [0, 0, 0, 0],
  R: [255, 0, 0, 255],
  G: [0, 255, 0, 255],
  B: [0, 0, 255, 255],
  W: [255, 255, 255, 255],
  w: [245, 250, 248, 255],
  r: [255, 0, 0, 100],
}

/** 1文字を1ピクセルとして、テスト用の画像を作る。 */
export const fromText = (...rows: string[]): RgbaImage => {
  const image = createImage(rows[0]?.length ?? 0, rows.length)
  image.data.set([...rows.join("")].flatMap((letter) => COLORS[letter] ?? []))
  return image
}

export const toText = ({ width, data }: RgbaImage): string[] => {
  const letters = Array.from({ length: data.length / 4 }, (_, index) => {
    const pixel = data.subarray(index * 4, index * 4 + 4).join()
    return Object.entries(COLORS).find(([, color]) => color.join() === pixel)?.[0] ?? "?"
  }).join("")
  return Array.from({ length: letters.length / width }, (_, y) =>
    letters.slice(y * width, (y + 1) * width),
  )
}
