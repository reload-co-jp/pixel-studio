import "fake-indexeddb/auto"
import { beforeEach, expect, test } from "vitest"
import { packArchive, unpackArchive } from "../../services/archive/archive"
import { createAnimationRepository } from "./animation-repository"
import { createIndexedDbStorage } from "./indexeddb-storage"
import { createProjectArchive } from "./project-archive"
import { createProjectRepository } from "./project-repository"
import type { StorageAdapter } from "./storage-adapter"
import { createTauriStorage } from "./tauri-storage"
import { createNodeFileSystem } from "./testing"

const images = {
  packArchive: async (...[files, folder]: Parameters<typeof packArchive>) =>
    packArchive(files, folder),
  unpackArchive: async (zip: Uint8Array) => unpackArchive(zip),
}
const size = { width: 16, height: 16 }
const png = new Uint8Array([1, 2, 3])

let database = 0
let storage: StorageAdapter
let projectId: string
let characterId: string
const { signal } = new AbortController()

beforeEach(async () => {
  storage = createIndexedDbStorage(`archive-${database++}`)
  const projects = createProjectRepository(storage)
  projectId = (await projects.create({ name: "勇者の旅", description: "RPG" })).id
  const character = { kind: "character", name: "勇者", size } as const
  characterId = (await projects.addAsset(projectId, character, png)).id
  await projects.updateStyle(projectId, { prompt: "16bit", defaultCanvas: size, colors: ["#112233"] })
  const animations = createAnimationRepository(storage)
  const input = { name: "待機", action: "idle", description: "", frameCount: 1, fps: 4, loop: true } as const
  const { id } = await animations.create(projectId, characterId, input, size)
  await animations.addFrameImage({ projectId, characterId, id }, 0, png)
})

test("Web版で書き出したプロジェクトを、デスクトップ版の保存先に取り込める", async () => {
  const file = await createProjectArchive(storage, images).pack(projectId, signal)
  expect(file.name).toBe("勇者の旅.zip")

  const { fs, dispose } = await createNodeFileSystem()
  try {
    const desktop = createTauriStorage(fs)
    const { project, skipped } = await createProjectArchive(desktop, images).unpack(
      file.bytes,
      signal,
    )
    expect(skipped).toEqual([])
    const source = await createProjectRepository(storage).load(projectId)
    const copy = await createProjectRepository(desktop).load(project.id)
    expect(copy).toEqual({ ...source, project: { ...source.project, id: project.id } })
    const { animations, issues } = await createAnimationRepository(desktop).list(
      project.id,
      characterId,
    )
    expect(issues).toEqual([])
    const image = animations[0]?.frames[0]?.image ?? ""
    expect(await createProjectRepository(desktop).readImage(project.id, image)).toEqual(png)
  } finally {
    await dispose()
  }
})

test("同じ保存先に取り込んでも、元のプロジェクトを上書きしない", async () => {
  const archive = createProjectArchive(storage, images)
  const { bytes } = await archive.pack(projectId, signal)
  const { project } = await archive.unpack(bytes, signal)
  expect(project.id).not.toBe(projectId)
  const { projects } = await createProjectRepository(storage).list()
  expect(projects.map(({ assetCount }) => assetCount)).toEqual([1, 1])
})

test("途中でキャンセルまたは失敗したプロジェクトを残さない", async () => {
  const { bytes } = await createProjectArchive(storage, images).pack(projectId, signal)
  const controller = new AbortController()
  let written = 0
  const cancelling: StorageAdapter = {
    ...storage,
    async writeFile(path, content) {
      await storage.writeFile(path, content)
      written += 1
      controller.abort()
    },
  }
  await expect(
    createProjectArchive(cancelling, images).unpack(bytes, controller.signal),
  ).rejects.toThrow()
  expect(written).toBe(1)
  expect(await storage.list("projects")).toHaveLength(1)
})

test("内容の正しくないproject.jsonと、新しいバージョンのデータを取り込まない", async () => {
  const archive = createProjectArchive(storage, images)
  const pack = (value: unknown) =>
    packArchive(
      [{ path: "project.json", bytes: new TextEncoder().encode(JSON.stringify(value)) }],
      "a",
    )
  await expect(archive.unpack(pack({ schemaVersion: 1 }), signal)).rejects.toMatchObject({
    code: "invalid-data",
  })
  await expect(archive.unpack(pack({ schemaVersion: 99 }), signal)).rejects.toMatchObject({
    code: "unsupported-version",
  })
  expect(await storage.list("projects")).toHaveLength(1)
})

test("書き出し中に追加された画像も、JSONと一緒に含める", async () => {
  const directory = `projects/${projectId}/objects/late`
  await storage.writeFile(`${directory}/object.json`, new TextEncoder().encode("{}"))
  const racing: StorageAdapter = {
    ...storage,
    async readFile(path) {
      // JSONを読む直前に、画像が追加された状態を再現する。
      if (path === `${directory}/object.json`) await storage.writeFile(`${directory}/image.png`, png)
      return storage.readFile(path)
    },
  }
  const { bytes } = await createProjectArchive(racing, images).pack(projectId, signal)
  expect(unpackArchive(bytes).files.map(({ path }) => path)).toContain("objects/late/image.png")
})
