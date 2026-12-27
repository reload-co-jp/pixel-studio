import { z } from "zod"
import {
  colorSchema,
  descriptionSchema,
  idSchema,
  nameSchema,
  schemaVersion,
  sizeSchema,
  timestampSchema,
} from "./common"

/** project.json。素材の一覧は持たず、各素材ディレクトリのJSONを唯一の情報源とする。 */
export const projectSchema = z.object({
  schemaVersion,
  id: idSchema,
  name: nameSchema,
  description: descriptionSchema,
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
})

/** style/style.json */
export const styleSchema = z.object({
  schemaVersion,
  prompt: z.string().max(4000),
  defaultCanvas: sizeSchema,
})

/** style/palette.json */
export const paletteSchema = z.object({
  schemaVersion,
  colors: z.array(colorSchema).max(256),
})

/** ワークスペース直下のrecent.json。プロジェクトデータには含めない。 */
export const recentProjectsSchema = z.object({
  schemaVersion,
  projects: z.array(z.object({ id: idSchema, openedAt: timestampSchema })),
})
