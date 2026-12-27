import "fake-indexeddb/auto"
import { beforeEach, describe, expect, test } from "vitest"
import { createIndexedDbStorage } from "./indexeddb-storage"
import { createProjectRepository, type ProjectRepository } from "./project-repository"
import type { StorageAdapter } from "./storage-adapter"

const png = new Uint8Array([1, 2, 3])
const size = { width: 32, height: 32 }
const text = (value: string): Uint8Array => new TextEncoder().encode(value)

let database = 0
let storage: StorageAdapter
let repository: ProjectRepository
let time: number
const clock = (): Date => new Date((time += 1000))

beforeEach(() => {
  time = Date.parse("2026-01-01T00:00:00Z")
  storage = createIndexedDbStorage(`repository-${database++}`)
  repository = createProjectRepository(storage, clock)
})

const create = (name = "RPG") => repository.create({ name, description: "説明" })

describe("プロジェクト", () => {
  test("作成した内容を、別のリポジトリから読み込める", async () => {
    const project = await create()
    const loaded = await createProjectRepository(storage).load(project.id)
    expect(loaded).toMatchObject({ project, assets: [], issues: [] })
    expect((await storage.list(`projects/${project.id}`)).map(({ name }) => name)).toEqual([
      "project.json",
      "style",
    ])
  })

  test("名前と説明を保存する", async () => {
    const project = await create()
    await repository.update(project.id, { name: " 新しい名前 ", description: "" })
    const loaded = await repository.load(project.id)
    expect(loaded.project).toMatchObject({ name: "新しい名前", description: "" })
    expect(loaded.project.createdAt).toBe(project.createdAt)
    expect(loaded.project.updatedAt > project.updatedAt).toBe(true)
  })

  test("空の名前は保存せず、元の内容を残す", async () => {
    const project = await create()
    await expect(repository.update(project.id, { name: " ", description: "" })).rejects.toThrow()
    expect((await repository.load(project.id)).project).toEqual(project)
  })

  test("最近開いた順に並べる", async () => {
    const a = await create("A")
    await create("B")
    await repository.markOpened(a.id)
    const { projects } = await repository.list()
    expect(projects.map(({ project }) => project.name)).toEqual(["A", "B"])
  })

  test("削除すると中身も履歴も残らない", async () => {
    const project = await create()
    await repository.addAsset(project.id, { kind: "object", name: "箱", size }, png)
    await repository.markOpened(project.id)
    await repository.remove(project.id)
    expect((await repository.list()).projects).toEqual([])
    expect(await storage.list("projects")).toEqual([])
  })

  test("壊れたプロジェクトがあっても、残りを一覧できる", async () => {
    await create("正常")
    await storage.writeFile("projects/broken/project.json", text("{"))
    const { projects, issues } = await repository.list()
    expect(projects.map(({ project }) => project.name)).toEqual(["正常"])
    expect(issues).toEqual([expect.stringContaining("projects/broken/project.json")])
  })

  test("作成に失敗したら途中のファイルを残さない", async () => {
    const failing = createProjectRepository({
      ...storage,
      writeFile: async (path, bytes) => {
        if (path.endsWith("project.json")) throw new Error("disk full")
        await storage.writeFile(path, bytes)
      },
    })
    await expect(failing.create({ name: "A", description: "" })).rejects.toThrow("disk full")
    expect(await storage.list("projects")).toEqual([])
  })

  test("読み込みをキャンセルできる", async () => {
    const project = await create()
    await repository.addAsset(project.id, { kind: "object", name: "箱", size }, png)
    const signal = AbortSignal.abort()
    await expect(repository.load(project.id, { signal })).rejects.toThrow(
      expect.objectContaining({ name: "AbortError" }),
    )
    await expect(repository.list({ signal })).rejects.toThrow(
      expect.objectContaining({ name: "AbortError" }),
    )
  })
})

describe("素材", () => {
  test("画像とJSONを仕様の場所に保存し、読み戻せる", async () => {
    const project = await create()
    const character = await repository.addAsset(project.id, { kind: "character", name: "勇者", size }, png)
    const tileset = await repository.addAsset(
      project.id,
      { kind: "tileset", name: "草原", size, tileSize: 16 },
      png,
    )
    expect(character.image).toBe(`characters/${character.id}/base.png`)
    expect(tileset.image).toBe(`tilesets/${tileset.id}/tileset.png`)
    expect(await repository.readImage(project.id, character.image)).toEqual(png)
    const loaded = await repository.load(project.id)
    expect(loaded.assets).toEqual([tileset, character])
    expect(loaded.project.updatedAt > project.updatedAt).toBe(true)
    expect((await repository.list()).projects[0]).toMatchObject({ assetCount: 2 })
  })

  test("名称変更と削除", async () => {
    const project = await create()
    const a = await repository.addAsset(project.id, { kind: "object", name: "箱", size }, png)
    const b = await repository.addAsset(project.id, { kind: "object", name: "樽", size }, png)
    await repository.renameAsset(project.id, a, "宝箱")
    await repository.removeAsset(project.id, b)
    const { assets } = await repository.load(project.id)
    expect(assets.map(({ name }) => name)).toEqual(["宝箱"])
    await expect(repository.readImage(project.id, b.image)).rejects.toMatchObject({ code: "not-found" })
  })

  test("壊れた素材とスタイルを報告し、残りを読み込む", async () => {
    const project = await create()
    const a = await repository.addAsset(project.id, { kind: "object", name: "箱", size }, png)
    await storage.writeFile(`projects/${project.id}/objects/broken/object.json`, text("{}"))
    await storage.writeFile(`projects/${project.id}/style/style.json`, text("{}"))
    const loaded = await repository.load(project.id)
    expect(loaded.assets).toEqual([a])
    expect(loaded.issues).toHaveLength(2)
  })

  test("JSONの保存に失敗したら画像も残さない", async () => {
    const project = await create()
    const failing = createProjectRepository({
      ...storage,
      writeFile: async (path, bytes) => {
        if (path.endsWith("object.json")) throw new Error("disk full")
        await storage.writeFile(path, bytes)
      },
    })
    await expect(
      failing.addAsset(project.id, { kind: "object", name: "箱", size }, png),
    ).rejects.toThrow("disk full")
    expect(await storage.list(`projects/${project.id}/objects`)).toEqual([])
  })
})
