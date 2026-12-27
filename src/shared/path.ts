/**
 * プロジェクト内で使う相対パスかを判定する。
 * 絶対パス・`..`・Windowsの区切り文字やドライブ指定を拒否し、ルート外への参照を防ぐ。
 */
export const isSafeRelativePath = (path: string): boolean =>
  path.length > 0 &&
  !/[\\:\0]/.test(path) &&
  path.split("/").every((segment) => segment !== "" && segment !== "." && segment !== "..")
