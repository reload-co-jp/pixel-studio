import type { z } from "zod"
import {
  type Asset,
  ASSET_KINDS,
  ASSET_LAYOUT,
  assetDirectory,
  type AssetInput,
  type AssetKind,
  type CharacterInput,
  createAsset,
} from "../../domain/asset/asset"
import {
  createDefaultPalette,
  createDefaultStyle,
  createProject,
  type Project,
  type ProjectContents,
  type ProjectInput,
  type ProjectStyleInput,
  type ProjectSummary,
} from "../../domain/project/project"
import { assetSchema } from "../../schemas/asset"
import { SCHEMA_VERSION } from "../../schemas/common"
import {
  paletteSchema,
  projectSchema,
  recentProjectsSchema,
  styleSchema,
} from "../../schemas/project"
import { AppError } from "../../shared/errors"
import { attempt, projectRoot as root, PROJECTS, readDocument, writeDocument } from "./documents"
import type { StorageAdapter } from "./storage-adapter"

const RECENT = "recent.json"
const STYLE = "style/style.json"
const PALETTE = "style/palette.json"
const PREVIEW_COUNT = 4

export type AssetRef = { kind: AssetKind; id: string }

type Options = { signal?: AbortSignal | undefined }

export type ProjectRepository = {
  list(options?: Options): Promise<{ projects: ProjectSummary[]; issues: string[] }>
  create(input: ProjectInput): Promise<Project>
  load(id: string, options?: Options): Promise<ProjectContents>
  /** 一覧で最近使ったものを先に出すための記録。 */
  markOpened(id: string): Promise<void>
  update(id: string, input: ProjectInput): Promise<Project>
  /** 以降の生成に引き継ぐ、共通のスタイルとパレットを保存する。 */
  updateStyle(id: string, input: ProjectStyleInput): Promise<void>
  remove(id: string): Promise<void>
  addAsset(projectId: string, input: AssetInput, png: Uint8Array): Promise<Asset>
  renameAsset(projectId: string, asset: AssetRef, name: string): Promise<Asset>
  updateCharacter(projectId: string, id: string, input: CharacterInput): Promise<void>
  removeAsset(projectId: string, asset: AssetRef): Promise<void>
  /** pathはプロジェクトルートからの相対パス。 */
  readImage(projectId: string, path: string): Promise<Uint8Array<ArrayBuffer>>
}

export const createProjectRepository = (
  storage: StorageAdapter,
  now: () => Date = () => new Date(),
): ProjectRepository => {
  const read = <T>(schema: z.ZodType<T>, path: string): Promise<T> =>
    readDocument(storage, schema, path)

  const write = <T>(schema: z.ZodType<T>, path: string, value: T): Promise<void> =>
    writeDocument(storage, schema, path, value)

  const readProject = async (id: string): Promise<Project> => {
    const path = `${root(id)}/project.json`
    const project = await read(projectSchema, path)
    if (project.id !== id) {
      throw new AppError("invalid-data", `${path} のidがフォルダー名と一致しません。`)
    }
    return project
  }

  const readAsset = async (projectId: string, { kind, id }: AssetRef): Promise<Asset> => {
    const path = `${root(projectId)}/${assetDirectory(kind, id)}/${ASSET_LAYOUT[kind].json}`
    const asset = await read(assetSchema, path)
    if (asset.id !== id || asset.kind !== kind) {
      throw new AppError("invalid-data", `${path} の内容が保存場所と一致しません。`)
    }
    return asset
  }

  const writeAsset = (projectId: string, asset: Asset): Promise<void> =>
    write(
      assetSchema,
      `${root(projectId)}/${assetDirectory(asset.kind, asset.id)}/${ASSET_LAYOUT[asset.kind].json}`,
      asset,
    )

  const readAssets = async (
    projectId: string,
    issues: string[],
    signal: AbortSignal | undefined,
  ): Promise<Asset[]> => {
    const assets: Asset[] = []
    for (const kind of ASSET_KINDS) {
      const entries = await storage.list(`${root(projectId)}/${ASSET_LAYOUT[kind].directory}`)
      for (const entry of entries) {
        signal?.throwIfAborted()
        if (!entry.isDirectory) continue
        const asset = await attempt(issues, () => readAsset(projectId, { kind, id: entry.name }))
        if (asset) assets.push(asset)
      }
    }
    return assets.toSorted((a, b) => b.createdAt.localeCompare(a.createdAt))
  }

  const touch = async (projectId: string): Promise<void> => {
    const project = await readProject(projectId)
    await write(projectSchema, `${root(projectId)}/project.json`, {
      ...project,
      updatedAt: now().toISOString(),
    })
  }

  const readRecent = async (): Promise<Map<string, string>> => {
    try {
      const recent = await read(recentProjectsSchema, RECENT)
      return new Map(recent.projects.map(({ id, openedAt }) => [id, openedAt]))
    } catch {
      // 並び順のための補助情報なので、読めない場合は空として扱う。
      return new Map()
    }
  }

  const writeRecent = (recent: Map<string, string>): Promise<void> =>
    write(recentProjectsSchema, RECENT, {
      schemaVersion: SCHEMA_VERSION,
      projects: Array.from(recent, ([id, openedAt]) => ({ id, openedAt })),
    })

  return {
    async list({ signal } = {}) {
      const issues: string[] = []
      const projects: ProjectSummary[] = []
      for (const entry of await storage.list(PROJECTS)) {
        signal?.throwIfAborted()
        if (!entry.isDirectory) continue
        const project = await attempt(issues, () => readProject(entry.name))
        if (!project) continue
        // 素材の問題はプロジェクトを開いたときに表示する。
        const assets = await readAssets(project.id, [], signal)
        projects.push({
          project,
          assetCount: assets.length,
          previews: assets.slice(0, PREVIEW_COUNT),
        })
      }
      const recent = await readRecent()
      signal?.throwIfAborted()
      const usedAt = ({ project }: ProjectSummary): string =>
        recent.get(project.id) ?? project.createdAt
      return {
        projects: projects.toSorted((a, b) => usedAt(b).localeCompare(usedAt(a))),
        issues,
      }
    },

    async create(input) {
      const project = createProject(input, now())
      const directory = root(project.id)
      // project.jsonを最後に書き、作成途中のプロジェクトが完成品として扱われないようにする。
      try {
        await write(styleSchema, `${directory}/${STYLE}`, createDefaultStyle())
        await write(paletteSchema, `${directory}/${PALETTE}`, createDefaultPalette())
        await write(projectSchema, `${directory}/project.json`, project)
      } catch (error) {
        await storage.remove(directory).catch(() => undefined)
        throw error
      }
      return project
    },

    async load(id, { signal } = {}) {
      const project = await readProject(id)
      signal?.throwIfAborted()
      const issues: string[] = []
      const style = await attempt(issues, () => read(styleSchema, `${root(id)}/${STYLE}`))
      const palette = await attempt(issues, () => read(paletteSchema, `${root(id)}/${PALETTE}`))
      const assets = await readAssets(id, issues, signal)
      signal?.throwIfAborted()
      return {
        project,
        style: style ?? createDefaultStyle(),
        palette: palette ?? createDefaultPalette(),
        assets,
        issues,
      }
    },

    async markOpened(id) {
      const recent = await readRecent()
      recent.set(id, now().toISOString())
      await writeRecent(recent)
    },

    async update(id, input) {
      const project: Project = {
        ...(await readProject(id)),
        name: input.name.trim(),
        description: input.description,
        updatedAt: now().toISOString(),
      }
      await write(projectSchema, `${root(id)}/project.json`, project)
      return project
    },

    async updateStyle(id, { prompt, defaultCanvas, colors }) {
      await write(paletteSchema, `${root(id)}/${PALETTE}`, { schemaVersion: SCHEMA_VERSION, colors })
      await write(styleSchema, `${root(id)}/${STYLE}`, {
        schemaVersion: SCHEMA_VERSION,
        prompt,
        defaultCanvas,
      })
      await touch(id)
    },

    async remove(id) {
      await storage.remove(root(id))
      const recent = await readRecent()
      if (recent.delete(id)) await writeRecent(recent)
    },

    async addAsset(projectId, input, png) {
      const asset = createAsset(input, now())
      // 画像、JSONの順に書き、画像のない素材が一覧に出ないようにする。
      try {
        await storage.writeFile(`${root(projectId)}/${asset.image}`, png)
        await writeAsset(projectId, asset)
      } catch (error) {
        await storage
          .remove(`${root(projectId)}/${assetDirectory(asset.kind, asset.id)}`)
          .catch(() => undefined)
        throw error
      }
      await touch(projectId)
      return asset
    },

    async renameAsset(projectId, ref, name) {
      const asset: Asset = {
        ...(await readAsset(projectId, ref)),
        name: name.trim(),
        updatedAt: now().toISOString(),
      }
      await writeAsset(projectId, asset)
      await touch(projectId)
      return asset
    },

    async updateCharacter(projectId, id, input) {
      const asset = await readAsset(projectId, { kind: "character", id })
      if (asset.kind !== "character") return
      const { description, appearance, stylePrompt, palette } = input
      await writeAsset(projectId, {
        ...asset,
        description,
        appearance,
        stylePrompt,
        palette,
        updatedAt: now().toISOString(),
      })
      await touch(projectId)
    },

    async removeAsset(projectId, { kind, id }) {
      await storage.remove(`${root(projectId)}/${assetDirectory(kind, id)}`)
      await touch(projectId)
    },

    readImage: (projectId, path) => storage.readFile(`${root(projectId)}/${path}`),
  }
}
