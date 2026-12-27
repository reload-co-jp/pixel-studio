/** ディレクトリ名としても使う、英小文字と数字だけのID。 */
export const createId = (prefix: string): string => {
  const bytes = crypto.getRandomValues(new Uint8Array(8))
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("")
  return `${prefix}-${hex}`
}
