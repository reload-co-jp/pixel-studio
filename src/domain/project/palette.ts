import { AppError } from "../../shared/errors"

/** 空白・改行・カンマで区切った`#rrggbb`の一覧を読み取る。重複は取り除く。 */
export const parsePalette = (text: string): string[] => {
  const colors = text
    .split(/[\s,、]+/)
    .filter((value) => value !== "")
    .map((value) => (value.startsWith("#") ? value : `#${value}`).toLowerCase())
  const invalid = colors.find((color) => !/^#[0-9a-f]{6}$/.test(color))
  if (invalid) {
    throw new AppError("invalid-data", `「${invalid}」は色として読み取れません。#rrggbbの形式で入力してください。`)
  }
  const unique = [...new Set(colors)]
  if (unique.length > 256) throw new AppError("invalid-data", "パレットは256色までにしてください。")
  return unique
}

export const formatPalette = (colors: readonly string[]): string => colors.join(" ")
