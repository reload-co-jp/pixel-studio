import { AppError } from "../../shared/errors"
import { createId } from "../../shared/id"
import { assertDirectory, assertPath, byName, notFound, type StorageAdapter } from "./storage-adapter"

/** ワークスペースのルートに固定したファイルシステム。Tauriのfsプラグインから作る。 */
export type NativeFileSystem = {
  readFile(path: string): Promise<Uint8Array<ArrayBuffer>>
  writeFile(path: string, bytes: Uint8Array): Promise<void>
  readDir(path: string): Promise<{ name: string; isDirectory: boolean }[]>
  /** 移動先が存在する場合は置き換える。 */
  rename(from: string, to: string): Promise<void>
  mkdir(path: string): Promise<void>
  remove(path: string): Promise<void>
  exists(path: string): Promise<boolean>
}

const TEMPORARY = /\.tmp-[0-9a-f]+$/

const guard = async <T>(message: string, operate: () => Promise<T>): Promise<T> => {
  try {
    return await operate()
  } catch (cause) {
    if (cause instanceof AppError) throw cause
    throw new AppError("storage-failed", message, { cause })
  }
}

export const createTauriStorage = (fs: NativeFileSystem): StorageAdapter => ({
  async readFile(path) {
    assertPath(path)
    return guard(`${path} を読み込めませんでした。`, async () => {
      if (!(await fs.exists(path))) throw notFound(path)
      return fs.readFile(path)
    })
  },
  async writeFile(path, bytes) {
    assertPath(path)
    await guard(`${path} を保存できませんでした。空き容量とアクセス権を確認してください。`, async () => {
      const separator = path.lastIndexOf("/")
      await fs.mkdir(separator < 0 ? "" : path.slice(0, separator))
      // 書き込み途中で終了しても既存ファイルが壊れないよう、一時ファイルを書き終えてから置き換える。
      const temporary = `${path}.${createId("tmp")}`
      try {
        await fs.writeFile(temporary, bytes)
        await fs.rename(temporary, path)
      } catch (error) {
        await fs.remove(temporary).catch(() => undefined)
        throw error
      }
    })
  },
  async list(directory) {
    assertDirectory(directory)
    return guard("保存フォルダーの一覧を取得できませんでした。", async () => {
      if (!(await fs.exists(directory))) return []
      const entries = await fs.readDir(directory)
      return entries
        .filter(({ name }) => !TEMPORARY.test(name))
        .map(({ name, isDirectory }) => ({ name, isDirectory }))
        .toSorted(byName)
    })
  },
  async remove(path) {
    assertPath(path)
    await guard(`${path} を削除できませんでした。`, async () => {
      if (await fs.exists(path)) await fs.remove(path)
    })
  },
})
