import type { Asset, Size } from "../../domain/asset/asset"
import {
  createGeneration,
  type Generation,
  generationDirectory,
  type GenerationInput,
  type ReferenceImage,
} from "../../domain/generation/generation"
import { generationSchema } from "../../schemas/generation"
import { AppError } from "../../shared/errors"
import { attempt, projectRoot, readDocument, writeDocument } from "./documents"
import type { ProjectRepository } from "./project-repository"
import type { StorageAdapter } from "./storage-adapter"

/** 生成履歴。完成した候補をすぐに保存し、素材として選ばなかった画像も失わないようにする。 */
export type GenerationRepository = {
  list(
    projectId: string,
    options?: { signal?: AbortSignal },
  ): Promise<{ generations: Generation[]; issues: string[] }>
  create(
    projectId: string,
    input: GenerationInput,
    engine: Pick<Generation, "provider" | "model">,
    references: readonly ReferenceImage[],
  ): Promise<Generation>
  addCandidate(projectId: string, id: string, png: Uint8Array, size: Size): Promise<Generation>
  /**
   * 候補を新しい素材として保存する。既存の素材と、履歴に残る元の候補は変更しない。
   * 整形した場合は、その結果をprocessedに渡す。
   */
  saveAsAsset(
    projectId: string,
    id: string,
    index: number,
    name: string,
    processed?: { png: Uint8Array; size: Size },
  ): Promise<Asset>
  remove(projectId: string, id: string): Promise<void>
}

export const createGenerationRepository = (
  storage: StorageAdapter,
  projects: ProjectRepository,
  now: () => Date = () => new Date(),
): GenerationRepository => {
  const jsonPath = (projectId: string, id: string): string =>
    `${projectRoot(projectId)}/${generationDirectory(id)}/generation.json`

  const read = async (projectId: string, id: string): Promise<Generation> => {
    const path = jsonPath(projectId, id)
    const generation = await readDocument(storage, generationSchema, path)
    if (generation.id !== id) {
      throw new AppError("invalid-data", `${path} のidがフォルダー名と一致しません。`)
    }
    return generation
  }

  const write = (projectId: string, generation: Generation): Promise<void> =>
    writeDocument(storage, generationSchema, jsonPath(projectId, generation.id), generation)

  const remove = (projectId: string, id: string): Promise<void> =>
    storage.remove(`${projectRoot(projectId)}/${generationDirectory(id)}`)

  return {
    async list(projectId, { signal } = {}) {
      const issues: string[] = []
      const generations: Generation[] = []
      for (const entry of await storage.list(`${projectRoot(projectId)}/history`)) {
        signal?.throwIfAborted()
        if (!entry.isDirectory) continue
        const generation = await attempt(issues, () => read(projectId, entry.name))
        // 候補が1枚もないものは、生成中か失敗した生成なので表示しない。
        if (generation && generation.candidates.length > 0) generations.push(generation)
      }
      return {
        generations: generations.toSorted((a, b) => b.createdAt.localeCompare(a.createdAt)),
        issues,
      }
    },

    async create(projectId, input, engine, references) {
      const generation = createGeneration(input, engine, references, now())
      try {
        for (const [index, { bytes }] of references.entries()) {
          await storage.writeFile(`${projectRoot(projectId)}/${generation.references[index]}`, bytes)
        }
        await write(projectId, generation)
      } catch (error) {
        await remove(projectId, generation.id).catch(() => undefined)
        throw error
      }
      return generation
    },

    async addCandidate(projectId, id, png, size) {
      // 生成中にプロジェクトが削除されていた場合は、ここでnot-foundになる。
      const generation = await read(projectId, id)
      const image = `${generationDirectory(id)}/candidate-${generation.candidates.length + 1}.png`
      await storage.writeFile(`${projectRoot(projectId)}/${image}`, png)
      const updated: Generation = {
        ...generation,
        candidates: [...generation.candidates, { image, size, assetId: null }],
      }
      await write(projectId, updated)
      return updated
    },

    async saveAsAsset(projectId, id, index, name, processed) {
      const generation = await read(projectId, id)
      const candidate = generation.candidates[index]
      if (!candidate) throw new AppError("not-found", "選択した候補が見つかりません。")
      const base = {
        name,
        description: generation.prompt.slice(0, 2000),
        size: processed?.size ?? candidate.size,
      }
      const asset = await projects.addAsset(
        projectId,
        generation.kind === "character"
          ? { ...base, kind: "character", palette: generation.palette }
          : { ...base, kind: generation.kind },
        processed?.png ?? (await projects.readImage(projectId, candidate.image)),
      )
      await write(projectId, {
        ...generation,
        candidates: generation.candidates.map((value, position) =>
          position === index ? { ...value, assetId: asset.id } : value,
        ),
      })
      return asset
    },

    remove,
  }
}
