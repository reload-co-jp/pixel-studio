import { useSyncExternalStore } from "react"

export type Route =
  | { page: "projects" }
  | { page: "settings" }
  | { page: "project"; id: string }
  | { page: "generate"; projectId: string; sourceAssetId: string | undefined }

export const projectHref = (id: string): string => `#/projects/${id}`
export const generateHref = (projectId: string, sourceAssetId?: string): string =>
  `${projectHref(projectId)}/generate${sourceAssetId ? `/${sourceAssetId}` : ""}`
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
  const match = /^#\/projects\/([a-z0-9-]+)(\/generate(?:\/([a-z0-9-]+))?)?$/.exec(hash)
  const id = match?.[1]
  if (!id) return { page: "projects" }
  return match[2]
    ? { page: "generate", projectId: id, sourceAssetId: match[3] }
    : { page: "project", id }
}
