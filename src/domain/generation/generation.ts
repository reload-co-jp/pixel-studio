import type { z } from "zod"
import { SCHEMA_VERSION } from "../../schemas/common"
import type { generationSchema } from "../../schemas/generation"
import { createId } from "../../shared/id"

export type Generation = z.infer<typeof generationSchema>
export type GenerationKind = Generation["kind"]

export const REFERENCE_EXTENSIONS = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
} as const
export type ReferenceMimeType = keyof typeof REFERENCE_EXTENSIONS
export type ReferenceImage = { mimeType: ReferenceMimeType; bytes: Uint8Array<ArrayBuffer> }

export const REFERENCE_MIME_TYPES = ["image/png", "image/jpeg", "image/webp"] as const satisfies
  readonly ReferenceMimeType[]

export const referenceMimeType = (path: string): ReferenceMimeType =>
  REFERENCE_MIME_TYPES.find((type) => path.endsWith(`.${REFERENCE_EXTENSIONS[type]}`)) ?? "image/png"

/** 利用者が指定する生成条件。 */
export type GenerationInput = Pick<
  Generation,
  "kind" | "prompt" | "targetSize" | "transparent" | "palette" | "sourceAssetId"
>

export const generationDirectory = (id: string): string => `history/${id}`

export const createGeneration = (
  input: GenerationInput,
  engine: Pick<Generation, "provider" | "model">,
  references: readonly ReferenceImage[],
  now: Date,
): Generation => {
  const id = createId("generation")
  return {
    schemaVersion: SCHEMA_VERSION,
    id,
    createdAt: now.toISOString(),
    provider: engine.provider,
    model: engine.model,
    kind: input.kind,
    prompt: input.prompt.trim(),
    targetSize: input.targetSize,
    transparent: input.transparent,
    palette: input.palette,
    sourceAssetId: input.sourceAssetId,
    references: references.map(
      ({ mimeType }, index) =>
        `${generationDirectory(id)}/reference-${index + 1}.${REFERENCE_EXTENSIONS[mimeType]}`,
    ),
    candidates: [],
  }
}
