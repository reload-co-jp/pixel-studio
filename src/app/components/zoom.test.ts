import { expect, test } from "vitest"
import { fitZoom, stepZoom } from "./zoom"

test.each([
  [{ width: 32, height: 32 }, 24],
  [{ width: 32, height: 256 }, 3],
  [{ width: 1600, height: 100 }, 0.5],
  [{ width: 8192, height: 8192 }, 0.0625],
])("%j を800×800に収める", (image, expected) => {
  expect(fitZoom(image, { width: 800, height: 800 })).toBe(expected)
})

test("倍率を1段階ずつ変え、端で止まる", () => {
  expect(stepZoom(4, 1)).toBe(6)
  expect(stepZoom(1, -1)).toBe(0.5)
  expect(stepZoom(64, 1)).toBeUndefined()
  expect(stepZoom(0.0625, -1)).toBeUndefined()
})
