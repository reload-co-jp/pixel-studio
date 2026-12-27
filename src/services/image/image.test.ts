import { encode } from "fast-png"
import { describe, expect, test } from "vitest"
import { inspectImage } from "./inspect"
import { applyPalette, countColors, extractPalette, limitColors, parseHex, toHex } from "./palette"
import { decodePng, encodePng } from "./png"
import { findBounds, moveContent } from "./position"
import { processImage, type ProcessOptions } from "./process-image"
import { enlarge, resizeDominant, resizeNearest, resizeToCanvas } from "./resize"
import { createImage, crop } from "./rgba-image"
import { fromText, toText } from "./testing"
import { hardenAlpha, removeBackground } from "./transparency"

describe("PNG", () => {
  test("書き出した画像を同じ画素で読み戻せる", () => {
    const image = fromText("RG.", "rBW")
    expect(decodePng(encodePng(image))).toEqual(image)
  })

  test.each([
    ["グレースケール", { channels: 1, data: [0, 255] }, [0, 0, 0, 255, 255, 255, 255, 255]],
    ["グレースケール＋アルファ", { channels: 2, data: [10, 0, 20, 255] }, [10, 10, 10, 0, 20, 20, 20, 255]],
    ["RGB", { channels: 3, data: [1, 2, 3, 4, 5, 6] }, [1, 2, 3, 255, 4, 5, 6, 255]],
  ])("%sをRGBAに変換する", (_, { channels, data }, expected) => {
    const png = encode({ width: 2, height: 1, channels, depth: 8, data: new Uint8Array(data) })
    expect([...decodePng(png).data]).toEqual(expected)
  })

  test("16ビットを8ビットに変換する", () => {
    const png = encode({ width: 1, height: 1, channels: 3, depth: 16, data: new Uint16Array([65535, 0, 32896]) })
    expect([...decodePng(png).data]).toEqual([255, 0, 128, 255])
  })

  test("途中で切れたPNGを拒否する", () => {
    const png = encodePng(createImage(16, 16))
    expect(() => decodePng(png.subarray(0, 45))).toThrow(
      expect.objectContaining({ code: "invalid-image" }),
    )
  })
})

describe("リサイズ", () => {
  test("最近傍補間で整数倍に拡大し、元に戻せる", () => {
    const image = fromText("RG", ".B")
    const large = resizeNearest(image, { width: 4, height: 4 })
    expect(toText(large)).toEqual(["RRGG", "RRGG", "..BB", "..BB"])
    expect(resizeNearest(large, image)).toEqual(image)
  })

  test("最も多い色を採用し、にじみや中心のノイズを無視する", () => {
    const image = fromText("RRRGGG", "RBRGWG", "RRRGGG")
    expect(toText(resizeDominant(image, { width: 2, height: 1 }))).toEqual(["RG"])
    expect(toText(resizeNearest(image, { width: 2, height: 1 }))).toEqual(["BW"])
  })

  test("半分より多くが透明なマスは透明にする", () => {
    const image = fromText("R.R.", "..R.", "RRRR", "RR..")
    expect(toText(resizeDominant(image, { width: 2, height: 2 }))).toEqual([".R", "RR"])
  })

  test("縦横比が違うとき、収めるか埋めるかを選べる", () => {
    const image = fromText("RG")
    const size = { width: 2, height: 3 }
    expect(toText(resizeToCanvas(image, size, { method: "nearest", fit: "contain" }))).toEqual([
      "..",
      "RG",
      "..",
    ])
    const covered = toText(resizeToCanvas(image, size, { method: "nearest", fit: "cover" }))
    expect(covered.join("")).toMatch(/^[RG]{6}$/)
  })

  test("小さな画像だけを整数倍に拡大する", () => {
    expect(enlarge(createImage(16, 24), 512)).toMatchObject({ width: 352, height: 528 })
    const large = createImage(600, 10)
    expect(enlarge(large, 512)).toBe(large)
  })
})

describe("透過", () => {
  test("外周からつながる背景だけを消し、内側の同じ色を残す", () => {
    const image = fromText("WwWWW", "WRRRW", "wRWRW", "WRRRW", "WWWWw")
    expect(toText(removeBackground(image, 16))).toEqual([".....", ".RRR.", ".RWR.", ".RRR.", "....."])
  })

  test("許容値を超える色は残す", () => {
    const image = fromText("WWWW", "WWwW", "WWWW")
    expect(toText(removeBackground(image, 0))[1]).toBe("..w.")
  })

  test("すでに透過済みの画像は変えない", () => {
    const image = fromText("....", ".RR.", "RRRR")
    expect(removeBackground(image, 32)).toBe(image)
  })

  test("半透明をなくす", () => {
    const image = fromText("rR.")
    image.data[7] = 200
    expect(toText(hardenAlpha(image))).toEqual([".R."])
  })
})

describe("パレット", () => {
  test("最も近い色に置き換え、透明部分は変えない", () => {
    const palette = ["#f00000", "#ffffff"].map(parseHex)
    const result = applyPalette(fromText("Rw."), palette)
    expect([...result.data]).toEqual([240, 0, 0, 255, 255, 255, 255, 255, 0, 0, 0, 0])
  })

  test("指定した色数に収め、似た色をまとめる", () => {
    const image = fromText("RRRWw", "RRRww", "BBBBB")
    const colors = countColors(limitColors(image, 3)).map(({ color }) => toHex(color))
    expect(colors).toHaveLength(3)
    expect(colors).toEqual(expect.arrayContaining(["#ff0000", "#0000ff"]))
  })

  test("色数が足りていれば元の色を保つ", () => {
    const image = fromText("RGB.")
    expect(limitColors(image, 3)).toEqual(image)
  })

  test("多くの色があっても、上限を超えない", () => {
    const image = createImage(64, 64)
    image.data.forEach((_, index) => {
      image.data[index] = index % 4 === 3 ? 255 : (index * 7919) % 256
    })
    expect(extractPalette(image, 16)).toHaveLength(16)
    expect(countColors(limitColors(image, 16)).length).toBeLessThanOrEqual(16)
  })

  test("16進数と相互に変換できる", () => {
    expect(toHex(parseHex("#0a0b0c"))).toBe("#0a0b0c")
  })
})

describe("位置", () => {
  const image = fromText("R....", "RR...", ".....", ".....")

  test("描かれている範囲を求める", () => {
    expect(findBounds(image)).toEqual({ x: 0, y: 0, width: 2, height: 2 })
    expect(findBounds(createImage(3, 3))).toBeUndefined()
  })

  test.each([
    ["center", 0, 0, [".....", ".R...", ".RR..", "....."]],
    ["bottom", 0, 0, [".....", ".....", ".R...", ".RR.."]],
    ["none", 1, -1, [".RR..", ".....", ".....", "....."]],
    ["bottom", 3, 0, [".....", ".....", "....R", "....R"]],
  ] as const)("%s（%d, %d）", (alignment, offsetX, offsetY, expected) => {
    expect(toText(moveContent(image, { alignment, offsetX, offsetY }))).toEqual(expected)
  })

  test("一部を切り出す", () => {
    expect(toText(crop(image, { x: 1, y: 1, width: 2, height: 2 }))).toEqual(["R.", ".."])
  })
})

describe("検証", () => {
  test("半透明・端への接触・色数を報告する", () => {
    expect(inspectImage(fromText("rG.", "..."))).toEqual({
      size: { width: 3, height: 2 },
      colorCount: 2,
      translucentPixels: 1,
      hasTransparency: true,
      isEmpty: false,
      touchesEdge: true,
    })
  })

  test("空の画像と、余白のある画像", () => {
    expect(inspectImage(createImage(2, 2))).toMatchObject({ isEmpty: true, touchesEdge: false })
    expect(inspectImage(fromText("...", ".R.", "..."))).toMatchObject({ touchesEdge: false })
  })
})

test("背景付きの大きな画像を、指定サイズの透過ドット絵に整える", () => {
  const sprite = fromText("WWWW", "WRBW", "WRBW", "WWWW")
  const options: ProcessOptions = {
    size: { width: 4, height: 4 },
    fit: "contain",
    method: "dominant",
    backgroundTolerance: 16,
    colors: { mode: "palette", palette: ["#ff0000", "#0000ff"] },
    alignment: "bottom",
    offsetX: 0,
    offsetY: 0,
  }
  const { png, report } = processImage(encodePng(enlarge(sprite, 100)), options)
  expect(toText(decodePng(png)).slice(0, 2)).toEqual(["....", "...."])
  expect(report).toMatchObject({ size: options.size, colorCount: 2, translucentPixels: 0 })
})
