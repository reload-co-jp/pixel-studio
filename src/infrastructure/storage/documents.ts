import type { z } from "zod"
import { decodeDocument, encodeDocument } from "../../schemas/document"
import { isAbortError, toUserMessage } from "../../shared/errors"
import type { StorageAdapter } from "./storage-adapter"

export const PROJECTS = "projects"
export const projectRoot = (id: string): string => `${PROJECTS}/${id}`

export const readDocument = async <T>(
  storage: StorageAdapter,
  schema: z.ZodType<T>,
  path: string,
): Promise<T> => decodeDocument(schema, await storage.readFile(path), path)

export const writeDocument = async <T>(
  storage: StorageAdapter,
  schema: z.ZodType<T>,
  path: string,
  value: T,
): Promise<void> => storage.writeFile(path, encodeDocument(schema, value, path))

/** 失敗した項目はissuesに記録し、残りの読み込みを続ける。 */
export const attempt = async <T>(
  issues: string[],
  operate: () => Promise<T>,
): Promise<T | undefined> => {
  try {
    return await operate()
  } catch (error) {
    if (isAbortError(error)) throw error
    issues.push(toUserMessage(error))
    return undefined
  }
}
