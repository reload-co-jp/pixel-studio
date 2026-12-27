import { appDataDir } from "@tauri-apps/api/path"
import { open, save } from "@tauri-apps/plugin-dialog"
import { exists, mkdir, readDir, readFile, remove, rename, writeFile } from "@tauri-apps/plugin-fs"
import type { ExportedFile } from "../../services/exported-file"
import { AppError } from "../../shared/errors"
import type { NativeFileSystem } from "../storage/tauri-storage"

const WORKSPACE = "pixel-studio:workspace"

const createTauriFileSystem = (root: string): NativeFileSystem => {
  // Windowsでも、`/`区切りのパスをそのまま使える。
  const at = (path: string): string => (path === "" ? root : `${root}/${path}`)
  return {
    readFile: (path) => readFile(at(path)),
    writeFile: (path, bytes) => writeFile(at(path), bytes),
    readDir: (path) => readDir(at(path)),
    rename: (from, to) => rename(at(from), at(to)),
    mkdir: (path) => mkdir(at(path), { recursive: true }),
    remove: (path) => remove(at(path), { recursive: true }),
    exists: (path) => exists(at(path)),
  }
}

export type TauriWorkspace = {
  fileSystem: NativeFileSystem
  directory: string
  isDefault: boolean
  /** 指定した保存先を開けなかった場合の、そのパス。 */
  unavailable?: string
}

/**
 * 保存先を開く。外付けドライブの取り外しなどで開けない場合は標準の保存先を使い、
 * 再び接続したときに戻れるよう、指定は消さない。
 */
export const openTauriWorkspace = async (): Promise<TauriWorkspace> => {
  const standard = await appDataDir()
  const chosen = window.localStorage.getItem(WORKSPACE)
  const available = chosen !== null && (await exists(chosen).catch(() => false))
  const directory = available ? chosen : standard
  return {
    fileSystem: createTauriFileSystem(directory),
    directory,
    isDefault: chosen === null,
    ...(chosen !== null && !available && { unavailable: chosen }),
  }
}

/** 保存先のフォルダーを選ぶ。選んだフォルダーの読み書きは、dialogプラグインが許可する。 */
export const chooseWorkspace = async (): Promise<boolean> => {
  const directory = await open({ directory: true, recursive: true, title: "保存先を選択" })
  if (directory === null) return false
  window.localStorage.setItem(WORKSPACE, directory)
  return true
}

export const resetWorkspace = (): void => window.localStorage.removeItem(WORKSPACE)

/** 保存する場所を利用者が選ぶ。取りやめた場合はundefinedを返す。 */
export const saveWithDialog = async ({
  name,
  bytes,
}: ExportedFile): Promise<string | undefined> => {
  const extension = name.slice(name.lastIndexOf(".") + 1)
  const path = await save({
    defaultPath: name,
    filters: [{ name: extension.toUpperCase(), extensions: [extension] }],
  })
  if (path === null) return undefined
  try {
    await writeFile(path, bytes)
  } catch (cause) {
    throw new AppError(
      "storage-failed",
      `${path} を保存できませんでした。空き容量とアクセス権を確認してください。`,
      { cause },
    )
  }
  return `${path} に保存しました。`
}
