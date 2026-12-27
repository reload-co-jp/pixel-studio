import { appDataDir, BaseDirectory } from "@tauri-apps/api/path"
import { exists, mkdir, readDir, readFile, remove, rename, writeFile } from "@tauri-apps/plugin-fs"
import type { NativeFileSystem } from "../storage/tauri-storage"

const baseDir = BaseDirectory.AppData

export const createTauriFileSystem = async (): Promise<{
  fileSystem: NativeFileSystem
  directory: string
}> => ({
  directory: await appDataDir(),
  fileSystem: {
    readFile: (path) => readFile(path, { baseDir }),
    writeFile: (path, bytes) => writeFile(path, bytes, { baseDir }),
    readDir: (path) => readDir(path, { baseDir }),
    rename: (from, to) => rename(from, to, { oldPathBaseDir: baseDir, newPathBaseDir: baseDir }),
    mkdir: (path) => mkdir(path, { baseDir, recursive: true }),
    remove: (path) => remove(path, { baseDir, recursive: true }),
    exists: (path) => exists(path, { baseDir }),
  },
})
