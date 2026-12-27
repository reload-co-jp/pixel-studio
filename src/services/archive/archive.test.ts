import { randomBytes } from "node:crypto"
import { strToU8, zipSync } from "fflate"
import { expect, test } from "vitest"
import { type ArchiveFile, assertArchiveSize, packArchive, unpackArchive } from "./archive"

const text = (value: string) => new Uint8Array(strToU8(value))
const manifest = { "project.json": strToU8("{}") }

test("フォルダーにまとめ、日本語の名前でも同じ内容に戻せる", () => {
  const files: ArchiveFile[] = [
    { path: "project.json", bytes: text("{}") },
    { path: "characters/a/base.png", bytes: new Uint8Array([1, 2, 3]) },
    { path: "exports/a/勇者.gif", bytes: new Uint8Array([4]) },
  ]
  expect(unpackArchive(packArchive(files, "勇者の旅"))).toEqual({ files, skipped: [] })
})

test("フォルダーのないZIPを読み、OSのファイルを無視する", () => {
  const zip = zipSync({
    ...manifest,
    "__MACOSX/project.json": strToU8("x"),
    "characters/.DS_Store": strToU8("x"),
    "setup.exe": strToU8("x"),
  })
  const { files, skipped } = unpackArchive(zip)
  expect(files.map(({ path }) => path)).toEqual(["project.json"])
  expect(skipped).toEqual(["setup.exe"])
})

test.each(["../evil.png", "/etc/a.png", "a/../../b.png", "C:/a.png", "a\\..\\b.png"])(
  "安全でないパス %s を拒否する",
  (path) => {
    expect(() => unpackArchive(zipSync({ ...manifest, [path]: strToU8("x") }))).toThrow(
      "安全でないパス",
    )
  },
)

test("プロジェクトではないZIPと、複数のプロジェクトを含むZIPを拒否する", () => {
  expect(() => unpackArchive(zipSync({ "a.png": strToU8("x") }))).toThrow("project.json")
  const two = zipSync({ "a/project.json": strToU8("{}"), "b/project.json": strToU8("{}") })
  expect(() => unpackArchive(two)).toThrow("project.json")
})

test("壊れたファイルを拒否する", () => {
  const zip = zipSync(manifest)
  expect(() => unpackArchive(strToU8("not a zip"))).toThrow("読み取れません")
  expect(() => unpackArchive(zip.subarray(0, zip.length - 30))).toThrow("読み取れません")
})

test("展開後の大きさを、展開する前に確かめる", () => {
  // 圧縮率としてはあり得る範囲で、大きさだけが上限を超えるZIPにする。
  const noise = new Uint8Array(randomBytes(1_200_000))
  const zip = zipSync({ ...manifest, "a.png": noise })
  // 中央ディレクトリに書かれた、a.pngの展開後の大きさを1.1GBに書き換える。
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength)
  let header = zip.length - 22
  while (view.getUint32(header, true) !== 0x02014b50) header -= 1
  view.setUint32(header + 24, 1.1 * 1024 ** 3, true)
  expect(() => unpackArchive(zip)).toThrow("大きすぎます")
  expect(() => assertArchiveSize(50_001, 0)).toThrow("大きすぎます")
})
