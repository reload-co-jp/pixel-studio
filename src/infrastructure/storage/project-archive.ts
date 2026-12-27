import type { Project } from "../../domain/project/project"
import { projectSchema } from "../../schemas/project"
import { decodeDocument, encodeDocument } from "../../schemas/document"
import { type ArchiveFile, assertArchiveSize } from "../../services/archive/archive"
import type { ExportedFile } from "../../services/exported-file"
import type { ImageProcessor } from "../../services/image/image-processor"
import { AppError } from "../../shared/errors"
import { createId } from "../../shared/id"
import { toFileName } from "../export/exporter"
import { projectRoot, readDocument } from "./documents"
import type { StorageAdapter } from "./storage-adapter"

const MANIFEST = "project.json"

export type ProjectArchive = {
  pack(projectId: string, signal: AbortSignal): Promise<ExportedFile>
  /**
   * 新しいプロジェクトとして取り込む。IDを付け直すため、既存のプロジェクトは上書きしない。
   * skippedは取り込まなかったファイルの名前。
   */
  unpack(
    zip: Uint8Array,
    signal: AbortSignal,
  ): Promise<{ project: Project; skipped: string[] }>
}

export const createProjectArchive = (
  storage: StorageAdapter,
  images: Pick<ImageProcessor, "packArchive" | "unpackArchive">,
): ProjectArchive => ({
  async pack(projectId, signal) {
    const root = projectRoot(projectId)
    const project = await readDocument(storage, projectSchema, `${root}/${MANIFEST}`)
    const files: ArchiveFile[] = []
    let total = 0

    const add = async (path: string): Promise<void> => {
      signal.throwIfAborted()
      const bytes = await storage.readFile(`${root}/${path}`)
      total += bytes.length
      assertArchiveSize(files.length + 1, total)
      files.push({ path, bytes })
    }
    const collect = async (directory: string): Promise<void> => {
      const prefix = directory === "" ? "" : `${directory}/`
      const list = () => storage.list(`${root}${directory === "" ? "" : `/${directory}`}`)
      const isDocument = (name: string): boolean => name.endsWith(".json")
      // 画像はJSONより先に保存される。JSONを読んだ後に一覧を取り直せば、
      // 書き出し中に生成が進んでも、JSONが参照する画像を取りこぼさない。
      for (const { name, isDirectory } of await list()) {
        if (!isDirectory && isDocument(name)) await add(`${prefix}${name}`)
      }
      for (const { name, isDirectory } of await list()) {
        if (isDirectory) await collect(`${prefix}${name}`)
        else if (!isDocument(name)) await add(`${prefix}${name}`)
      }
    }
    await collect("")

    const name = toFileName(project.name)
    return {
      name: `${name}.zip`,
      mimeType: "application/zip",
      bytes: await images.packArchive(files, name, signal),
    }
  },

  async unpack(zip, signal) {
    const { files, skipped } = await images.unpackArchive(zip, signal)
    const manifest = files.find(({ path }) => path === MANIFEST)
    if (!manifest) throw new AppError("invalid-data", `${MANIFEST} が見つかりません。`)
    const project: Project = {
      ...decodeDocument(projectSchema, manifest.bytes, MANIFEST),
      id: createId("project"),
    }
    const root = projectRoot(project.id)
    // project.jsonを最後に書き、取り込み途中のプロジェクトが完成品として扱われないようにする。
    try {
      for (const { path, bytes } of files) {
        signal.throwIfAborted()
        if (path !== MANIFEST) await storage.writeFile(`${root}/${path}`, bytes)
      }
      signal.throwIfAborted()
      await storage.writeFile(
        `${root}/${MANIFEST}`,
        encodeDocument(projectSchema, project, MANIFEST),
      )
    } catch (error) {
      await storage.remove(root).catch(() => undefined)
      throw error
    }
    return { project, skipped }
  },
})
