import { isTauri } from "@tauri-apps/api/core"
import type { ExportedFile } from "../../services/exported-file"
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
import { createProjectArchive, type ProjectArchive } from "../storage/project-archive"
import { createProjectRepository, type ProjectRepository } from "../storage/project-repository"
import type { StorageAdapter } from "../storage/storage-adapter"
import { createTauriStorage } from "../storage/tauri-storage"
import { createTilesetRepository, type TilesetRepository } from "../storage/tileset-repository"

/** 利用者が保存先のフォルダーを変えるための操作。変えた後はRuntimeを作り直す。 */
export type WorkspaceControl = {
  isDefault: boolean
  /** 選んだ場合はtrueを返す。 */
  choose(): Promise<boolean>
  reset(): void
}

export type Runtime = {
  repository: ProjectRepository
  generations: GenerationRepository
  animations: AnimationRepository
  tilesets: TilesetRepository
  archive: ProjectArchive
  settings: SettingsStore
  exporter: Exporter
  images: ImageProcessor
  /** 保存先を利用者に示す説明。 */
  storageLabel: string
  /** 保存先について、利用者に注意を促す文章。 */
  storageWarning?: string
  /** 保存先を変えられない環境ではundefinedになる。 */
  workspace?: WorkspaceControl
}

type Delivery = Pick<Exporter, "saveAs"> & {
  describe: (path: string, files: readonly ExportedFile[]) => string
}

const assemble = (
  storage: StorageAdapter,
  storageLabel: string,
  { describe, saveAs }: Delivery,
): Runtime => {
  const repository = createProjectRepository(storage)
  const images = createWorkerImageProcessor()
  return {
    repository,
    generations: createGenerationRepository(storage, repository),
    animations: createAnimationRepository(storage),
    tilesets: createTilesetRepository(storage, images),
    archive: createProjectArchive(storage, images),
    settings: createSettingsStore(window.localStorage, window.sessionStorage),
    exporter: createExporter(storage, describe, saveAs),
    images,
    storageLabel,
  }
}

// 保存を順番に行う仕組みはRuntimeごとに持つ。生成中に保存先を切り替えて戻しても
// 書き込みが競合しないよう、同じ保存先では同じRuntimeを使う。
const tauriRuntimes = new Map<string, Runtime>()

const createTauriRuntime = async (): Promise<Runtime> => {
  const { chooseWorkspace, openTauriWorkspace, resetWorkspace, saveWithDialog } = await import(
    "./tauri-file-system"
  )
  const { fileSystem, directory, isDefault, unavailable } = await openTauriWorkspace()
  const runtime =
    tauriRuntimes.get(directory) ??
    assemble(createTauriStorage(fileSystem), directory, {
      describe: (path, files) =>
        `${files.map(({ name }) => name).join("、")} を保存しました：${directory}/${path}`,
      saveAs: saveWithDialog,
    })
  tauriRuntimes.set(directory, runtime)
  return {
    ...runtime,
    ...(unavailable !== undefined && {
      storageWarning: `指定した保存先 ${unavailable} を開けないため、標準の保存先を表示しています。ドライブの接続を確認して再起動するか、設定で保存先を選び直してください。`,
    }),
    workspace: { isDefault, choose: chooseWorkspace, reset: resetWorkspace },
  }
}

/** 実行環境の違いはここで吸収し、UIと共通ロジックには渡さない。 */
export const createRuntime = async (): Promise<Runtime> => {
  if (isTauri()) return createTauriRuntime()
  // 容量不足時にブラウザが素材を自動削除しないよう要求する。拒否されても動作は続けられる。
  void navigator.storage?.persist?.().catch(() => false)
  return assemble(
    createIndexedDbStorage(),
    "このブラウザ内（サイトデータを消去すると削除されます）",
    { describe: (_, files) => downloadFiles(files), saveAs: async (file) => downloadFiles([file]) },
  )
}
