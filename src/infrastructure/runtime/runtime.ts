import { isTauri } from "@tauri-apps/api/core"
import type { ImageProcessor } from "../../services/image/image-processor"
import { createWorkerImageProcessor } from "../image/worker-image-processor"
import { createSettingsStore, type SettingsStore } from "../settings/settings-store"
import {
  createGenerationRepository,
  type GenerationRepository,
} from "../storage/generation-repository"
import { createIndexedDbStorage } from "../storage/indexeddb-storage"
import { createProjectRepository, type ProjectRepository } from "../storage/project-repository"
import type { StorageAdapter } from "../storage/storage-adapter"
import { createTauriStorage } from "../storage/tauri-storage"

export type Runtime = {
  repository: ProjectRepository
  generations: GenerationRepository
  settings: SettingsStore
  images: ImageProcessor
  /** 保存先を利用者に示す説明。 */
  storageLabel: string
}

const assemble = (storage: StorageAdapter, storageLabel: string): Runtime => {
  const repository = createProjectRepository(storage)
  return {
    repository,
    generations: createGenerationRepository(storage, repository),
    settings: createSettingsStore(window.localStorage, window.sessionStorage),
    images: createWorkerImageProcessor(),
    storageLabel,
  }
}

/** 実行環境の違いはここで吸収し、UIと共通ロジックには渡さない。 */
export const createRuntime = async (): Promise<Runtime> => {
  if (isTauri()) {
    const { createTauriFileSystem } = await import("./tauri-file-system")
    const { fileSystem, directory } = await createTauriFileSystem()
    return assemble(createTauriStorage(fileSystem), directory)
  }
  // 容量不足時にブラウザが素材を自動削除しないよう要求する。拒否されても動作は続けられる。
  void navigator.storage?.persist?.().catch(() => false)
  return assemble(
    createIndexedDbStorage(),
    "このブラウザ内（サイトデータを消去すると削除されます）",
  )
}
