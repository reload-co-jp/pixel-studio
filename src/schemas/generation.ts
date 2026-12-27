import { z } from "zod"
import {
  colorSchema,
  idSchema,
  relativePathSchema,
  schemaVersion,
  sizeSchema,
  timestampSchema,
} from "./common"

export const MAX_PROMPT_LENGTH = 4000
export const MAX_REFERENCES = 4
export const MAX_CANDIDATES = 4

/** AIで直接生成できる種類。タイルセットは専用の生成処理で扱う。 */
export const GENERATION_KINDS = ["character", "object", "background"] as const

/** history/<id>/generation.json。APIキーなどの認証情報は含めない。 */
export const generationSchema = z.object({
  schemaVersion,
  id: idSchema,
  createdAt: timestampSchema,
  provider: z.string().min(1).max(100),
  model: z.string().min(1).max(100),
  kind: z.enum(GENERATION_KINDS),
  prompt: z.string().trim().min(1).max(MAX_PROMPT_LENGTH),
  /** 仕上がりのドット数。AIが返す画像の大きさとは異なる。 */
  targetSize: sizeSchema,
  transparent: z.boolean(),
  palette: z.array(colorSchema).max(256),
  /** 編集元の素材。指定した場合、referencesの先頭がその画像になる。 */
  sourceAssetId: idSchema.nullable(),
  references: z.array(relativePathSchema).max(MAX_REFERENCES),
  candidates: z.array(
    z.object({
      image: relativePathSchema,
      size: sizeSchema,
      /** 素材として保存した場合のID。 */
      assetId: idSchema.nullable(),
    }),
  ),
})
