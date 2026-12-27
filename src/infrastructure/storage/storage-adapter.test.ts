import "fake-indexeddb/auto"
import { readdir } from "node:fs/promises"
import { afterEach, beforeEach, describe, expect, test } from "vitest"
import { createIndexedDbStorage } from "./indexeddb-storage"
import type { StorageAdapter } from "./storage-adapter"
import { createTauriStorage } from "./tauri-storage"
import { createNodeFileSystem } from "./testing"

const bytes = (...values: number[]): Uint8Array => new Uint8Array(values)
let database = 0

describe.each([
  [
    "IndexedDB",
    async () => ({
      storage: createIndexedDbStorage(`storage-${database++}`),
      dispose: async () => undefined,
    }),
  ],
  [
    "Tauri",
    async () => {
      const { fs, dispose } = await createNodeFileSystem()
      return { storage: createTauriStorage(fs), dispose }
    },
  ],
])("%s", (_, setup) => {
  let storage: StorageAdapter
  let dispose: () => Promise<unknown>
  beforeEach(async () => {
    ;({ storage, dispose } = await setup())
  })
  afterEach(() => dispose())

  test("書き込みと上書き", async () => {
    await storage.writeFile("a/b/c.bin", bytes(1, 2, 3))
    await storage.writeFile("a/b/c.bin", bytes(9))
    expect(await storage.readFile("a/b/c.bin")).toEqual(bytes(9))
  })

  test("バッファーの一部を指すビューは、その範囲だけを保存する", async () => {
    await storage.writeFile("a.bin", bytes(1, 2, 3, 4).subarray(1, 3))
    expect(await storage.readFile("a.bin")).toEqual(bytes(2, 3))
  })

  test("存在しないファイルはnot-found", async () => {
    await expect(storage.readFile("none")).rejects.toMatchObject({ code: "not-found" })
  })

  test("直下の要素だけを名前順で返す", async () => {
    await storage.writeFile("p/z.txt", bytes())
    await storage.writeFile("p/dir/x.txt", bytes())
    await storage.writeFile("p/dir/y.txt", bytes())
    await storage.writeFile("p-other/x.txt", bytes())
    expect(await storage.list("p")).toEqual([
      { name: "dir", isDirectory: true },
      { name: "z.txt", isDirectory: false },
    ])
    expect((await storage.list("")).map(({ name }) => name)).toEqual(["p", "p-other"])
    expect(await storage.list("none")).toEqual([])
  })

  test("中身ごと削除し、名前の似た項目は残す", async () => {
    await storage.writeFile("p/dir/x.txt", bytes())
    await storage.writeFile("p2/x.txt", bytes())
    await storage.remove("p")
    await storage.remove("none")
    expect((await storage.list("")).map(({ name }) => name)).toEqual(["p2"])
  })

  test("ルートの外を指すパスを拒否する", async () => {
    const expected = { code: "invalid-path" }
    await expect(storage.readFile("../a")).rejects.toMatchObject(expected)
    await expect(storage.writeFile("/a", bytes())).rejects.toMatchObject(expected)
    await expect(storage.list("a/..")).rejects.toMatchObject(expected)
    await expect(storage.remove("")).rejects.toMatchObject(expected)
  })
})

describe("Tauriの安全な書き込み", () => {
  test.each(["writeFile", "rename"] as const)(
    "%sに失敗しても元のファイルが残り、一時ファイルは残らない",
    async (method) => {
      const { root, fs, dispose } = await createNodeFileSystem()
      await createTauriStorage(fs).writeFile("a.json", bytes(1))
      const failing = createTauriStorage({
        ...fs,
        [method]: async (path: string) => {
          if (method === "writeFile") await fs.writeFile(path, bytes(0)) // 書きかけの状態
          throw new Error("disk full")
        },
      })

      await expect(failing.writeFile("a.json", bytes(2, 2))).rejects.toMatchObject({
        code: "storage-failed",
      })
      expect(await failing.readFile("a.json")).toEqual(bytes(1))
      expect(await readdir(root)).toEqual(["a.json"])
      await dispose()
    },
  )

  test("異常終了で残った一時ファイルを一覧に出さない", async () => {
    const { fs, dispose } = await createNodeFileSystem()
    await fs.writeFile("a.json.tmp-0123abcd", bytes(1))
    expect(await createTauriStorage(fs).list("")).toEqual([])
    await dispose()
  })
})
