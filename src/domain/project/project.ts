import type { z } from "zod"
import { SCHEMA_VERSION } from "../../schemas/common"
import type { paletteSchema, projectSchema, styleSchema } from "../../schemas/project"
import { createId } from "../../shared/id"
import type { Asset } from "../asset/asset"

export type Project = z.infer<typeof projectSchema>
export type ProjectStyle = z.infer<typeof styleSchema>
export type ProjectPalette = z.infer<typeof paletteSchema>

/** 読み込んだプロジェクト。issuesは読み込めなかったファイルの説明。 */
export type ProjectContents = {
  project: Project
  style: ProjectStyle
  palette: ProjectPalette
  assets: Asset[]
  issues: string[]
}

export type ProjectSummary = {
  project: Project
  assetCount: number
  /** 一覧に出すサムネイル用の素材。 */
  previews: Asset[]
}

export type ProjectInput = Pick<Project, "name" | "description">

export type ProjectStyleInput = Pick<ProjectStyle, "prompt" | "defaultCanvas"> &
  Pick<ProjectPalette, "colors">

export const createProject = (input: ProjectInput, now: Date): Project => ({
  schemaVersion: SCHEMA_VERSION,
  id: createId("project"),
  name: input.name.trim(),
  description: input.description,
  createdAt: now.toISOString(),
  updatedAt: now.toISOString(),
})

export const createDefaultStyle = (): ProjectStyle => ({
  schemaVersion: SCHEMA_VERSION,
  prompt: "",
  defaultCanvas: { width: 32, height: 32 },
})

export const createDefaultPalette = (): ProjectPalette => ({
  schemaVersion: SCHEMA_VERSION,
  colors: [],
})
