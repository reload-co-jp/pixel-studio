import { useSyncExternalStore } from "react"

export type Route =
  | { page: "projects" }
  | { page: "settings" }
  | { page: "project"; id: string }
  | { page: "generate"; projectId: string; sourceAssetId: string | undefined }
  | { page: "animate"; projectId: string; characterId: string }
  | { page: "tiles"; projectId: string; tilesetId: string }
  | { page: "process"; projectId: string; target: ProcessTarget }

/** 整形する画像。生成履歴の候補か、保存済みの素材。 */
export type ProcessTarget =
  | { type: "candidate"; generationId: string; index: number }
  | { type: "asset"; assetId: string }

export const projectHref = (id: string): string => `#/projects/${id}`
export const generateHref = (projectId: string, sourceAssetId?: string): string =>
  `${projectHref(projectId)}/generate${sourceAssetId ? `/${sourceAssetId}` : ""}`
export const animateHref = (projectId: string, characterId: string): string =>
  `${projectHref(projectId)}/animate/${characterId}`
export const tilesHref = (projectId: string, tilesetId: string): string =>
  `${projectHref(projectId)}/tiles/${tilesetId}`
export const processHref = (projectId: string, target: ProcessTarget): string =>
  `${projectHref(projectId)}/process/${
    target.type === "asset" ? target.assetId : `${target.generationId}/${target.index}`
  }`
export const PROJECTS_HREF = "#/"
export const SETTINGS_HREF = "#/settings"

const subscribe = (notify: () => void): (() => void) => {
  window.addEventListener("hashchange", notify)
  return () => window.removeEventListener("hashchange", notify)
}

/** 静的配信とTauriの両方で動くよう、サーバー設定のいらないハッシュで画面を切り替える。 */
export const useHashRoute = (): Route => {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash)
  if (hash === SETTINGS_HREF) return { page: "settings" }
  const animate = /^#\/projects\/([a-z0-9-]+)\/animate\/([a-z0-9-]+)$/.exec(hash)
  if (animate?.[1] && animate[2]) {
    return { page: "animate", projectId: animate[1], characterId: animate[2] }
  }
  const tiles = /^#\/projects\/([a-z0-9-]+)\/tiles\/([a-z0-9-]+)$/.exec(hash)
  if (tiles?.[1] && tiles[2]) return { page: "tiles", projectId: tiles[1], tilesetId: tiles[2] }
  const process = /^#\/projects\/([a-z0-9-]+)\/process\/([a-z0-9-]+)(?:\/(\d+))?$/.exec(hash)
  if (process?.[1] && process[2]) {
    const [, projectId, id, index] = process
    return {
      page: "process",
      projectId,
      target:
        index === undefined
          ? { type: "asset", assetId: id }
          : { type: "candidate", generationId: id, index: Number(index) },
    }
  }
  const match = /^#\/projects\/([a-z0-9-]+)(\/generate(?:\/([a-z0-9-]+))?)?$/.exec(hash)
  const id = match?.[1]
  if (!id) return { page: "projects" }
  return match[2]
    ? { page: "generate", projectId: id, sourceAssetId: match[3] }
    : { page: "project", id }
}
