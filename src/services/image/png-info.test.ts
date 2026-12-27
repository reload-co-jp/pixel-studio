import { expect, test } from "vitest"
import { readPngSize } from "./png-info"

const header = (width: number, height: number): Uint8Array => {
  const bytes = new Uint8Array(33)
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52])
  const view = new DataView(bytes.buffer)
  view.setUint32(16, width)
  view.setUint32(20, height)
  return bytes
}

test("画像サイズを読み取る", () => {
  expect(readPngSize(header(48, 300))).toEqual({ width: 48, height: 300 })
})

test("大きなバッファーの途中を指すビューでも読み取れる", () => {
  const buffer = new Uint8Array(100)
  buffer.set(header(16, 24), 7)
  expect(readPngSize(buffer.subarray(7, 40))).toEqual({ width: 16, height: 24 })
})

test.each([
  ["空", new Uint8Array()],
  ["途中で切れたPNG", header(16, 16).subarray(0, 20)],
  ["PNG以外", new TextEncoder().encode("GIF89a".repeat(10))],
  ["幅が0", header(0, 16)],
  ["大きすぎる", header(8193, 16)],
])("%sの画像を拒否する", (_, bytes) => {
  expect(() => readPngSize(bytes)).toThrow(expect.objectContaining({ code: "invalid-image" }))
})
