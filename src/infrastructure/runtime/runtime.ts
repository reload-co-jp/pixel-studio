import { isTauri } from "@tauri-apps/api/core"
import type { ExportedFile } from "../../services/animation/export-animation"
import type { ImageProcessor } from "../../services/image/image-processor"
import { createExporter, downloadFiles, type Exporter } from "../export/exporter"
import { createWorkerImageProcessor } from "../image/worker-image-processor"
import { createSettingsStore, type SettingsStore } from "../settings/settings-store"
import { type AnimationRepository, createAnimationRepository } from "../storage/animation-repository"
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
  animations: AnimationRepository
  settings: SettingsStore
  exporter: Exporter
  images: ImageProcessor
  /** 保存先を利用者に示す説明。 */
  storageLabel: string
}

const assemble = (
  storage: StorageAdapter,
  storageLabel: string,
  deliver: (path: string, files: readonly ExportedFile[]) => string,
): Runtime => {
  const repository = createProjectRepository(storage)
  return {
    repository,
    generations: createGenerationRepository(storage, repository),
    animations: createAnimationRepository(storage),
    exporter: createExporter(storage, deliver),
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
    return assemble(
      createTauriStorage(fileSystem),
      directory,
      (path, files) =>
        `${files.map(({ name }) => name).join("、")} を保存しました：${directory}/${path}`,
    )
  }
  // 容量不足時にブラウザが素材を自動削除しないよう要求する。拒否されても動作は続けられる。
  void navigator.storage?.persist?.().catch(() => false)
  return assemble(
    createIndexedDbStorage(),
    "このブラウザ内（サイトデータを消去すると削除されます）",
    downloadFiles,
  )
}
