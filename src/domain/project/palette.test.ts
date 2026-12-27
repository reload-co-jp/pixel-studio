import { expect, test } from "vitest"
import { parsePalette } from "./palette"

test("区切りと表記の揺れを吸収し、重複を除く", () => {
  expect(parsePalette(" #AABBCC,112233\n#aabbcc ")).toEqual(["#aabbcc", "#112233"])
  expect(parsePalette("")).toEqual([])
})

test("読み取れない色を示す", () => {
  expect(() => parsePalette("#112233 red")).toThrow("#red")
})
