import { AppError } from "../../shared/errors"
import { isSafeRelativePath } from "../../shared/path"

export type StorageEntry = { name: string; isDirectory: boolean }

/**
 * ワークスペース内のファイル操作。パスは`/`区切りの相対パスで、ルートだけは空文字で表す。
 */
export type StorageAdapter = {
  /** 存在しない場合はnot-foundのAppErrorを投げる。 */
  readFile(path: string): Promise<Uint8Array<ArrayBuffer>>
  /** 親ディレクトリも作成する。失敗しても既存ファイルの内容は変わらない。 */
  writeFile(path: string, bytes: Uint8Array): Promise<void>
  /** 直下の要素を名前順で返す。存在しない場合は空配列を返す。 */
  list(directory: string): Promise<StorageEntry[]>
  /** ファイル、またはディレクトリを中身ごと削除する。存在しない場合は何もしない。 */
  remove(path: string): Promise<void>
}

export const assertPath = (path: string): void => {
  if (!isSafeRelativePath(path)) {
    throw new AppError("invalid-path", "保存先のパスが正しくありません。")
  }
}

export const assertDirectory = (path: string): void => {
  if (path !== "") assertPath(path)
}

export const notFound = (path: string): AppError =>
  new AppError("not-found", `${path} が見つかりません。`)

export const byName = (a: StorageEntry, b: StorageEntry): number =>
  a.name < b.name ? -1 : a.name > b.name ? 1 : 0
