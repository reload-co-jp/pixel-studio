import { expect, test } from "vitest"
import type { GenerationInput } from "../../../domain/generation/generation"
import { buildPrompt } from "./build-prompt"

const input: GenerationInput = {
  kind: "character",
  prompt: " 青い剣士 ",
  targetSize: { width: 32, height: 48 },
  transparent: true,
  palette: ["#112233", "#445566"],
  sourceAssetId: null,
}
const context = { projectStyle: "", characterNotes: "", referenceCount: 0 }

test("入力・サイズ・パレット・透過を含む", () => {
  const prompt = buildPrompt(input, context)
  expect(prompt).toContain("青い剣士")
  expect(prompt).toContain("32x48")
  expect(prompt).toContain("#112233, #445566")
  expect(prompt).toContain("fully transparent")
  expect(prompt).not.toMatch(/attached|original sprite|Art style|false/)
})

test("共通スタイルとキャラクター情報を引き継ぐ", () => {
  const prompt = buildPrompt(input, { ...context, projectStyle: "黒い輪郭線", characterNotes: "銀髪" })
  expect(prompt).toContain("黒い輪郭線")
  expect(prompt).toContain("銀髪")
})

test("編集元と参考画像を区別する", () => {
  const editing = { ...input, sourceAssetId: "character-1" }
  expect(buildPrompt(editing, { ...context, referenceCount: 1 })).not.toContain("attached")
  expect(buildPrompt(editing, { ...context, referenceCount: 2 })).toContain("other attached")
  expect(buildPrompt(input, { ...context, referenceCount: 1 })).not.toContain("original sprite")
})
