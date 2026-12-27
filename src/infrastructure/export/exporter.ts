import type { ExportedFile } from "../../services/exported-file"
import { projectRoot } from "../storage/documents"
import type { StorageAdapter } from "../storage/storage-adapter"

export type Exporter = {
  /** プロジェクトのexports/配下に書き出し、利用者に保存場所を伝える文章を返す。 */
  save(projectId: string, directory: string, files: readonly ExportedFile[]): Promise<string>
  /** プロジェクトの外の、利用者が選んだ場所に渡す。取りやめた場合はundefinedを返す。 */
  saveAs(file: ExportedFile): Promise<string | undefined>
}

/** 利用者が付けた名前を、どのOSでも使えるファイル名にする。 */
export const toFileName = (name: string): string =>
  name
    // oxlint-disable-next-line no-control-regex
    .replace(/[\\/:*?"<>|.\u0000-\u001f]/g, "_")
    .trim()
    .slice(0, 60) || "untitled"

/** deliverは、保存後に利用者へファイルを渡す、または場所を伝える処理。 */
export const createExporter = (
  storage: StorageAdapter,
  deliver: (path: string, files: readonly ExportedFile[]) => string,
  saveAs: Exporter["saveAs"],
): Exporter => ({
  async save(projectId, directory, files) {
    const path = `${projectRoot(projectId)}/exports/${directory}`
    for (const { name, bytes } of files) await storage.writeFile(`${path}/${name}`, bytes)
    return deliver(path, files)
  },
  saveAs,
})

/** ブラウザでは保存領域を直接開けないため、ダウンロードも行う。 */
export const downloadFiles = (files: readonly ExportedFile[]): string => {
  for (const { name, mimeType, bytes } of files) {
    const url = URL.createObjectURL(new Blob([bytes], { type: mimeType }))
    const link = document.createElement("a")
    link.href = url
    link.download = name
    link.click()
    // ダウンロードが始まる前に無効にならないよう、少し待って解放する。
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  }
  return `${files.map(({ name }) => name).join("、")} をダウンロードしました。`
}
