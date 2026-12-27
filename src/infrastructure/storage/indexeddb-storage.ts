import { AppError } from "../../shared/errors"
import {
  assertDirectory,
  assertPath,
  byName,
  notFound,
  type StorageAdapter,
  type StorageEntry,
} from "./storage-adapter"

const STORE = "files"

const storageError = (cause: unknown): AppError =>
  cause instanceof DOMException && cause.name === "QuotaExceededError"
    ? new AppError("storage-failed", "ブラウザの保存容量が不足しています。", { cause })
    : new AppError("storage-failed", "ブラウザの保存領域を利用できませんでした。", { cause })

const openDatabase = (name: string): Promise<IDBDatabase> =>
  new Promise((resolve, reject) => {
    const request = indexedDB.open(name, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(storageError(request.error))
  })

/** パス配下の全キー。"0"は"/"の次の文字なので、"a/"以上"a0"未満がa配下になる。 */
const descendants = (path: string): IDBKeyRange => IDBKeyRange.bound(`${path}/`, `${path}0`, false, true)

/** ファイルのパスをキー、内容を値として保存する。トランザクション単位で反映されるため書きかけが残らない。 */
export const createIndexedDbStorage = (databaseName = "pixel-studio"): StorageAdapter => {
  let database: Promise<IDBDatabase> | undefined

  const run = async <T>(
    mode: IDBTransactionMode,
    operate: (store: IDBObjectStore) => IDBRequest<T>,
  ): Promise<T> => {
    database ??= openDatabase(databaseName)
    let db: IDBDatabase
    try {
      db = await database
    } catch (error) {
      database = undefined // 次の操作で開き直せるようにする
      throw error
    }
    return new Promise<T>((resolve, reject) => {
      try {
        const transaction = db.transaction(STORE, mode)
        const request = operate(transaction.objectStore(STORE))
        transaction.oncomplete = () => resolve(request.result)
        transaction.onabort = () => reject(storageError(transaction.error))
      } catch (error) {
        database = undefined
        reject(storageError(error))
      }
    })
  }

  return {
    async readFile(path) {
      assertPath(path)
      const value: unknown = await run("readonly", (store) => store.get(path))
      if (!(value instanceof Uint8Array)) throw notFound(path)
      return new Uint8Array(value)
    },
    async writeFile(path, bytes) {
      assertPath(path)
      // 大きなArrayBufferの一部を指すビューでも、必要な範囲だけを保存する。
      await run("readwrite", (store) => store.put(new Uint8Array(bytes), path))
    },
    async list(directory) {
      assertDirectory(directory)
      const keys = await run("readonly", (store) =>
        store.getAllKeys(directory === "" ? undefined : descendants(directory)),
      )
      const offset = directory === "" ? 0 : directory.length + 1
      const entries = new Map<string, StorageEntry>()
      for (const key of keys) {
        const [name, ...rest] = String(key).slice(offset).split("/")
        if (name) entries.set(name, { name, isDirectory: rest.length > 0 })
      }
      return [...entries.values()].toSorted(byName)
    },
    async remove(path) {
      assertPath(path)
      await run("readwrite", (store) => {
        store.delete(path)
        return store.delete(descendants(path))
      })
    },
  }
}
