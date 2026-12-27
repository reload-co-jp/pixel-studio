import { isTauri } from "@tauri-apps/api/core"
import { createIndexedDbStorage } from "../storage/indexeddb-storage"
import { createProjectRepository, type ProjectRepository } from "../storage/project-repository"
import { createTauriStorage } from "../storage/tauri-storage"

export type Runtime = {
  repository: ProjectRepository
  /** 保存先を利用者に示す説明。 */
  storageLabel: string
}

/** 実行環境の違いはここで吸収し、UIと共通ロジックには渡さない。 */
export const createRuntime = async (): Promise<Runtime> => {
  if (isTauri()) {
    const { createTauriFileSystem } = await import("./tauri-file-system")
    const { fileSystem, directory } = await createTauriFileSystem()
    return {
      repository: createProjectRepository(createTauriStorage(fileSystem)),
      storageLabel: directory,
    }
  }
  // 容量不足時にブラウザが素材を自動削除しないよう要求する。拒否されても動作は続けられる。
  void navigator.storage?.persist?.().catch(() => false)
  return {
    repository: createProjectRepository(createIndexedDbStorage()),
    storageLabel: "このブラウザ内（サイトデータを消去すると削除されます）",
  }
}
