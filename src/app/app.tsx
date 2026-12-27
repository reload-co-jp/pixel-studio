import { createRuntime } from "../infrastructure/runtime/runtime"
import { ErrorNotice } from "./components/notices"
import { processHref, type Route, useHashRoute } from "./hooks/use-hash-route"
import { useLoad } from "./hooks/use-load"
import { ReloadRuntimeContext, RuntimeContext } from "./hooks/use-runtime"
import { AnimatePage } from "./pages/animate-page"
import { GeneratePage } from "./pages/generate-page"
import { ProcessPage } from "./pages/process-page"
import { ProjectListPage } from "./pages/project-list-page"
import { ProjectPage } from "./pages/project-page"
import { SettingsPage } from "./pages/settings-page"
import { TilesetPage } from "./pages/tileset-page"

const Page = ({ route }: { route: Route }) => {
  switch (route.page) {
    case "projects":
      return <ProjectListPage />
    case "settings":
      return <SettingsPage />
    case "project":
      return <ProjectPage key={route.id} id={route.id} />
    case "generate":
      return (
        <GeneratePage
          key={`${route.projectId}/${route.sourceAssetId}`}
          projectId={route.projectId}
          sourceAssetId={route.sourceAssetId}
        />
      )
    case "animate":
      return (
        <AnimatePage
          key={route.characterId}
          projectId={route.projectId}
          characterId={route.characterId}
        />
      )
    case "tiles":
      return (
        <TilesetPage
          key={route.tilesetId}
          projectId={route.projectId}
          tilesetId={route.tilesetId}
        />
      )
    case "process":
      return (
        <ProcessPage
          key={processHref(route.projectId, route.target)}
          projectId={route.projectId}
          target={route.target}
        />
      )
  }
}

export const App = () => {
  const { data: runtime, error, reload } = useLoad(createRuntime)
  const route = useHashRoute()

  if (error !== undefined) return <ErrorNotice error={error} onRetry={reload} />
  if (!runtime) return <p role="status">起動中…</p>
  return (
    <RuntimeContext value={runtime}>
      <ReloadRuntimeContext value={reload}>
        <Page route={route} />
      </ReloadRuntimeContext>
    </RuntimeContext>
  )
}
