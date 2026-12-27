import { z } from "zod"
import { AppError } from "../shared/errors"
import { SCHEMA_VERSION } from "./common"

const versionedSchema = z.object({ schemaVersion: z.number() })

/** 保存済みJSONを読み取り、検証する。pathはエラー表示に使う。 */
export const decodeDocument = <T>(schema: z.ZodType<T>, bytes: Uint8Array, path: string): T => {
  let json: unknown
  try {
    json = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes))
  } catch (cause) {
    throw new AppError("invalid-data", `${path} をJSONとして読み取れません。`, { cause })
  }
  const version = versionedSchema.safeParse(json)
  if (version.success && version.data.schemaVersion > SCHEMA_VERSION) {
    throw new AppError(
      "unsupported-version",
      `${path} は新しいバージョンのPixel Studioで作成されています。アプリを更新してください。`,
    )
  }
  const result = schema.safeParse(json)
  if (!result.success) {
    const fields = result.error.issues.map((issue) => issue.path.join(".") || issue.message)
    throw new AppError("invalid-data", `${path} の内容が正しくありません（${fields.join(", ")}）。`, {
      cause: result.error,
    })
  }
  return result.data
}

/** 不正なデータを保存しないよう、書き込み前にも検証する。 */
export const encodeDocument = <T>(schema: z.ZodType<T>, value: T, path: string): Uint8Array => {
  const result = schema.safeParse(value)
  if (!result.success) {
    throw new AppError("invalid-data", `${path} に保存できない値が含まれています。`, {
      cause: result.error,
    })
  }
  return new TextEncoder().encode(`${JSON.stringify(result.data, null, 2)}\n`)
}
