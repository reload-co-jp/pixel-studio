import { expect, test } from "vitest"
import { createMockPng as header } from "../ai/providers/mock"
import { readPngSize } from "./png-info"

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
