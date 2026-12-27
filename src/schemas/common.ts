import { z } from "zod"
import { isSafeRelativePath } from "../shared/path"

export const SCHEMA_VERSION = 1

export const schemaVersion = z.literal(SCHEMA_VERSION)
export const idSchema = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
export const nameSchema = z.string().trim().min(1).max(100)
export const descriptionSchema = z.string().max(2000)
export const timestampSchema = z.iso.datetime()
export const relativePathSchema = z.string().refine(isSafeRelativePath, "相対パスではありません")
export const colorSchema = z.string().regex(/^#[0-9a-f]{6}$/i)

export const MAX_IMAGE_SIDE = 8192
const sideSchema = z.int().min(1).max(MAX_IMAGE_SIDE)
export const sizeSchema = z.object({ width: sideSchema, height: sideSchema })
