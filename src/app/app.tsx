import { createRuntime } from "../infrastructure/runtime/runtime"
import { ErrorNotice } from "./components/notices"
import { type Route, useHashRoute } from "./hooks/use-hash-route"
import { useLoad } from "./hooks/use-load"
import { RuntimeContext } from "./hooks/use-runtime"
import { GeneratePage } from "./pages/generate-page"
import { ProjectListPage } from "./pages/project-list-page"
import { ProjectPage } from "./pages/project-page"
import { SettingsPage } from "./pages/settings-page"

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
  }
}

export const App = () => {
  const { data: runtime, error, reload } = useLoad(createRuntime)
  const route = useHashRoute()

  if (error !== undefined) return <ErrorNotice error={error} onRetry={reload} />
  if (!runtime) return <p role="status">起動中…</p>
  return (
    <RuntimeContext value={runtime}>
      <Page route={route} />
    </RuntimeContext>
  )
}
