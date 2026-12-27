import { useSyncExternalStore } from "react"

export type Route = { page: "projects" } | { page: "project"; id: string }

export const projectHref = (id: string): string => `#/projects/${id}`
export const PROJECTS_HREF = "#/"

const subscribe = (notify: () => void): (() => void) => {
  window.addEventListener("hashchange", notify)
  return () => window.removeEventListener("hashchange", notify)
}

/** 静的配信とTauriの両方で動くよう、サーバー設定のいらないハッシュで画面を切り替える。 */
export const useHashRoute = (): Route => {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash)
  const id = /^#\/projects\/([a-z0-9-]+)$/.exec(hash)?.[1]
  return id ? { page: "project", id } : { page: "projects" }
}
