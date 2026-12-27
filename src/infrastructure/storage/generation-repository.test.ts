import "fake-indexeddb/auto"
import { beforeEach, expect, test } from "vitest"
import type { GenerationInput, ReferenceImage } from "../../domain/generation/generation"
import { generateCandidates } from "../../services/ai/generate-candidates"
import { createMockPng, createMockProvider, type MockResult } from "../../services/ai/providers/mock"
import { AppError } from "../../shared/errors"
import { createGenerationRepository, type GenerationRepository } from "./generation-repository"
import { createIndexedDbStorage } from "./indexeddb-storage"
import { createProjectRepository, type ProjectRepository } from "./project-repository"
import type { StorageAdapter } from "./storage-adapter"

const engine = { provider: "mock", model: "mock-1" }
const input: GenerationInput = {
  kind: "character",
  prompt: "青い剣士",
  targetSize: { width: 32, height: 32 },
  transparent: true,
  palette: ["#112233"],
  sourceAssetId: null,
}
const reference: ReferenceImage = { mimeType: "image/jpeg", bytes: new Uint8Array([7]) }
const size = { width: 64, height: 64 }
const png = createMockPng(64, 64)

let database = 0
let storage: StorageAdapter
let projects: ProjectRepository
let generations: GenerationRepository
let projectId: string

beforeEach(async () => {
  storage = createIndexedDbStorage(`generation-${database++}`)
  projects = createProjectRepository(storage)
  generations = createGenerationRepository(storage, projects)
  projectId = (await projects.create({ name: "RPG", description: "" })).id
})

/** 画面と同じ手順で生成し、履歴に保存する。 */
const generate = async (results: MockResult[], controller = new AbortController()) => {
  const { id } = await generations.create(projectId, input, engine, [reference])
  const outcome = await generateCandidates({
    provider: createMockProvider(results),
    request: { ...input, references: [reference] },
    count: results.length,
    signal: controller.signal,
    onCandidate: async (bytes, actual) => {
      await generations.addCandidate(projectId, id, bytes, actual)
    },
  })
  return { id, outcome }
}

test("生成した候補と条件を履歴に残し、素材として保存できる", async () => {
  const second = createMockPng(128, 64)
  const { id, outcome } = await generate([png, second])
  expect(outcome).toEqual({ failed: 0, reasons: [] })

  const [generation] = (await generations.list(projectId)).generations
  expect(generation).toMatchObject({ ...input, ...engine, id })
  expect(generation?.candidates.map((candidate) => candidate.size.width)).toEqual([64, 128])
  expect(await projects.readImage(projectId, generation?.references[0] ?? "")).toEqual(reference.bytes)

  const asset = await generations.saveAsAsset(projectId, id, 1, "剣士")
  expect(asset).toMatchObject({
    kind: "character",
    name: "剣士",
    description: "青い剣士",
    palette: ["#112233"],
    size: { width: 128, height: 64 },
  })
  expect(await projects.readImage(projectId, asset.image)).toEqual(second)
  const saved = (await generations.list(projectId)).generations[0]
  expect(saved?.candidates.map(({ assetId }) => assetId)).toEqual([null, asset.id])
})

test("一部が失敗しても、成功した候補を残して理由を返す", async () => {
  const { outcome } = await generate([
    png,
    new AppError("ai-failed", "混み合っています"),
    new AppError("ai-failed", "混み合っています"),
    new Uint8Array([0xff, 0xd8]),
  ])
  expect(outcome.failed).toBe(3)
  expect(outcome.reasons).toEqual(["混み合っています", expect.stringContaining("PNGとして読み取れない")])
  expect((await generations.list(projectId)).generations[0]?.candidates).toHaveLength(1)
})

test("キャンセルは失敗として数えない", async () => {
  const controller = new AbortController()
  controller.abort()
  expect((await generate([png], controller)).outcome).toEqual({ failed: 0, reasons: [] })
  expect((await generations.list(projectId)).generations).toEqual([])
})

test("履歴を削除しても、保存した素材は残る", async () => {
  const { id } = await generate([png])
  const asset = await generations.saveAsAsset(projectId, id, 0, "剣士")
  await generations.remove(projectId, id)
  expect((await generations.list(projectId)).generations).toEqual([])
  expect(await projects.readImage(projectId, asset.image)).toEqual(png)
})

test("生成中に削除したプロジェクトを復活させない", async () => {
  const { id } = await generations.create(projectId, input, engine, [])
  await projects.remove(projectId)
  await expect(generations.addCandidate(projectId, id, png, size)).rejects.toMatchObject({
    code: "not-found",
  })
  expect(await storage.list("projects")).toEqual([])
})

test("壊れた履歴を報告し、残りを返す", async () => {
  await generate([png])
  await storage.writeFile(
    `projects/${projectId}/history/broken/generation.json`,
    new TextEncoder().encode("{"),
  )
  const { generations: list, issues } = await generations.list(projectId)
  expect(list).toHaveLength(1)
  expect(issues).toHaveLength(1)
})
