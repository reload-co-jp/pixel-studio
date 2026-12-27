import { access, mkdir, mkdtemp, readdir, readFile, rename, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { NativeFileSystem } from "./tauri-storage"

/** Tauriのfsプラグインの代わりに、一時フォルダーを実際に読み書きするテスト用実装。 */
export const createNodeFileSystem = async (): Promise<{
  root: string
  fs: NativeFileSystem
  dispose: () => Promise<void>
}> => {
  const root = await mkdtemp(join(tmpdir(), "pixel-studio-"))
  const at = (path: string): string => join(root, path)
  return {
    root,
    dispose: () => rm(root, { recursive: true }),
    fs: {
      readFile: async (path) => new Uint8Array(await readFile(at(path))),
      writeFile: (path, bytes) => writeFile(at(path), bytes),
      readDir: async (path) => {
        const entries = await readdir(at(path), { withFileTypes: true })
        return entries.map((entry) => ({ name: entry.name, isDirectory: entry.isDirectory() }))
      },
      rename: (from, to) => rename(at(from), at(to)),
      mkdir: async (path) => {
        await mkdir(at(path), { recursive: true })
      },
      remove: (path) => rm(at(path), { recursive: true }),
      exists: (path) =>
        access(at(path)).then(
          () => true,
          () => false,
        ),
    },
  }
}
