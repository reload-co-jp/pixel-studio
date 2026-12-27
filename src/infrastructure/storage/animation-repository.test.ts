import "fake-indexeddb/auto"
import { beforeEach, expect, test } from "vitest"
import type { Animation, AnimationInput } from "../../domain/animation/animation"
import { createExporter, toFileName } from "../export/exporter"
import { type AnimationRepository, createAnimationRepository } from "./animation-repository"
import { createIndexedDbStorage } from "./indexeddb-storage"
import { createProjectRepository, type ProjectRepository } from "./project-repository"
import type { StorageAdapter } from "./storage-adapter"

const size = { width: 32, height: 32 }
const input: AnimationInput = {
  name: "待機",
  action: "idle",
  description: "",
  frameCount: 3,
  fps: 4,
  loop: true,
}
const png = (value: number): Uint8Array => new Uint8Array([value])

let database = 0
let storage: StorageAdapter
let projects: ProjectRepository
let animations: AnimationRepository
let projectId: string
let characterId: string
let animation: Animation
const key = () => ({ projectId, characterId, id: animation.id })

beforeEach(async () => {
  storage = createIndexedDbStorage(`animation-${database++}`)
  projects = createProjectRepository(storage)
  animations = createAnimationRepository(storage)
  projectId = (await projects.create({ name: "RPG", description: "" })).id
  const character = { kind: "character", name: "勇者", size } as const
  characterId = (await projects.addAsset(projectId, character, png(0))).id
  animation = await animations.create(projectId, characterId, input, size)
})

const load = async () => (await animations.list(projectId, characterId)).animations

test("画像のないフレームを持つアニメーションを保存する", async () => {
  expect(await load()).toEqual([animation])
  expect(animation.frames.map(({ image }) => image)).toEqual([null, null, null])
  expect(animation.canvas).toEqual(size)
})

test("同時に届いたフレームと編集を、すべて保存する", async () => {
  await Promise.all([
    ...[2, 0, 1].map((index) => animations.addFrameImage(key(), index, png(index))),
    animations.update(key(), { name: "呼吸", fps: 6, loop: false }),
  ])
  const [saved] = await load()
  expect(saved).toMatchObject({ name: "呼吸", fps: 6, loop: false })
  expect(saved?.frames.every(({ image }) => image !== null)).toBe(true)
  const image = saved?.frames[2]?.image ?? ""
  expect(image).toBe(`characters/${characterId}/animations/${animation.id}/frame-003.png`)
  expect(await projects.readImage(projectId, image)).toEqual(png(2))
})

test("再生成しても前の画像を残し、選び直せる", async () => {
  const first = (await animations.addFrameImage(key(), 0, png(1))).frames[0]?.image ?? ""
  await animations.updateFrame(key(), 0, { offsetX: 2 })
  const regenerated = (await animations.addFrameImage(key(), 0, png(2))).frames[0]
  expect(regenerated).toMatchObject({ offsetX: 0, variants: [first, regenerated?.image] })
  await animations.updateFrame(key(), 0, { image: first })
  const [saved] = await load()
  expect(await projects.readImage(projectId, saved?.frames[0]?.image ?? "")).toEqual(png(1))
})

test("存在しない画像は選べない", async () => {
  await expect(animations.updateFrame(key(), 0, { image: "other.png" })).rejects.toMatchObject({
    code: "invalid-data",
  })
  expect(await load()).toEqual([animation])
})

test("削除したアニメーションに、遅れて届いたフレームを追加しない", async () => {
  await animations.remove(key())
  await expect(animations.addFrameImage(key(), 0, png(1))).rejects.toMatchObject({
    code: "not-found",
  })
  expect(await load()).toEqual([])
})

test("キャラクター情報を更新しても、基準画像とアニメーションは変わらない", async () => {
  const change = { description: "主人公", appearance: "銀髪", stylePrompt: "", palette: ["#112233"] }
  await projects.updateCharacter(projectId, characterId, change)
  const { assets } = await projects.load(projectId)
  expect(assets[0]).toMatchObject({ ...change, name: "勇者", size })
  expect(await load()).toHaveLength(1)
})

test("書き出したファイルをexports/に保存する", async () => {
  const exporter = createExporter(
    storage,
    (path) => path,
    async () => undefined,
  )
  const files = [{ name: "a.gif", mimeType: "image/gif", bytes: new Uint8Array([1]) }]
  expect(await exporter.save(projectId, animation.id, files)).toBe(
    `projects/${projectId}/exports/${animation.id}`,
  )
  expect(await projects.readImage(projectId, `exports/${animation.id}/a.gif`)).toEqual(png(1))
})

test.each([
  ["勇者-歩く（Walk）", "勇者-歩く（Walk）"],
  ["a/b\\c:d*.png", "a_b_c_d__png"],
  ["../..", "_____"],
  [" ", "untitled"],
])("%jを安全なファイル名にする", (name, expected) => {
  expect(toFileName(name)).toBe(expected)
})
