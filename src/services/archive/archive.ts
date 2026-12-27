import { unzipSync, type Zippable, zipSync } from "fflate"
import { AppError } from "../../shared/errors"
import { isSafeRelativePath } from "../../shared/path"

export type ArchiveFile = { path: string; bytes: Uint8Array<ArrayBuffer> }

/** 展開後の合計。小さなZIPが巨大なデータに展開され、メモリを使い切ることを防ぐ。 */
export const MAX_ARCHIVE_BYTES = 1024 ** 3
const MAX_ARCHIVE_FILES = 50_000

/** プロジェクトを構成するファイルの種類。 */
const PROJECT_FILE = /\.(json|png|jpe?g|webp|gif)$/i
const IMAGE_FILE = /\.(png|jpe?g|webp|gif)$/i
/** OSがZIPを作るときに加える、プロジェクトと関係のないファイル。 */
const SYSTEM_FILE = /(^|\/)(__MACOSX\/|\.DS_Store$|Thumbs\.db$|desktop\.ini$)/i

export const assertArchiveSize = (files: number, bytes: number): void => {
  if (files > MAX_ARCHIVE_FILES || bytes > MAX_ARCHIVE_BYTES) {
    throw new AppError(
      "invalid-data",
      "プロジェクトが大きすぎます。合計1GB、5万ファイル以内にしてください。",
    )
  }
}

/** 展開したときにファイルが散らばらないよう、1つのフォルダーにまとめる。 */
export const packArchive = (
  files: readonly ArchiveFile[],
  folder: string,
): Uint8Array<ArrayBuffer> => {
  const entries: Zippable = {}
  for (const { path, bytes } of files) {
    // 画像は圧縮済みなので、再圧縮に時間をかけない。
    entries[`${folder}/${path}`] = [bytes, { level: IMAGE_FILE.test(path) ? 0 : 6 }]
  }
  return new Uint8Array(zipSync(entries))
}

/**
 * ZIPからプロジェクトのファイルを取り出す。project.jsonのある場所をルートとする。
 * skippedは、プロジェクトのファイルではないため取り込まないファイルの名前。
 */
export const unpackArchive = (
  zip: Uint8Array,
): { files: ArchiveFile[]; skipped: string[] } => {
  let count = 0
  let total = 0
  const skipped: string[] = []
  let entries: Record<string, Uint8Array>
  try {
    entries = unzipSync(zip, {
      filter: ({ name, originalSize }) => {
        if (name.endsWith("/") || SYSTEM_FILE.test(name)) return false
        if (!isSafeRelativePath(name)) {
          throw new AppError("invalid-path", "ZIPに、安全でないパスのファイルが含まれています。")
        }
        if (!PROJECT_FILE.test(name)) {
          skipped.push(name)
          return false
        }
        count += 1
        total += originalSize
        assertArchiveSize(count, total)
        return true
      },
    })
  } catch (cause) {
    if (cause instanceof AppError) throw cause
    throw new AppError("invalid-data", "ZIPファイルとして読み取れません。壊れている可能性があります。", {
      cause,
    })
  }
  const paths = Object.keys(entries)
  const roots = paths.filter((path) => /^([^/]+\/)?project\.json$/.test(path))
  const [manifest] = roots
  if (manifest === undefined || roots.length > 1) {
    throw new AppError(
      "invalid-data",
      "Pixel Studioのプロジェクトではありません。1つのproject.jsonを含むZIPを選んでください。",
    )
  }
  const root = manifest.slice(0, -"project.json".length)
  const files: ArchiveFile[] = []
  for (const [path, bytes] of Object.entries(entries)) {
    if (path.startsWith(root)) {
      files.push({ path: path.slice(root.length), bytes: new Uint8Array(bytes) })
    } else skipped.push(path)
  }
  return { files, skipped }
}
