import { expect, test } from "vitest"
import type { ReferenceImage } from "../../domain/generation/generation"
import { encodePng } from "../image/png"
import { readPngSize } from "../image/png-info"
import { createImage } from "../image/rgba-image"
import { enlargeReference } from "./enlarge-reference"

test("小さなPNGだけを拡大する", () => {
  const small: ReferenceImage = { mimeType: "image/png", bytes: encodePng(createImage(32, 16)) }
  expect(readPngSize(enlargeReference(small).bytes)).toEqual({ width: 512, height: 256 })
  const large: ReferenceImage = { mimeType: "image/png", bytes: encodePng(createImage(600, 16)) }
  expect(enlargeReference(large)).toBe(large)
  const jpeg: ReferenceImage = { mimeType: "image/jpeg", bytes: new Uint8Array([1]) }
  expect(enlargeReference(jpeg)).toBe(jpeg)
})
