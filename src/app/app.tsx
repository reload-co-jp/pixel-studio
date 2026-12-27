import { createRuntime } from "../infrastructure/runtime/runtime"
import { ErrorNotice } from "./components/notices"
import { useHashRoute } from "./hooks/use-hash-route"
import { useLoad } from "./hooks/use-load"
import { RuntimeContext } from "./hooks/use-runtime"
import { ProjectListPage } from "./pages/project-list-page"
import { ProjectPage } from "./pages/project-page"

export const App = () => {
  const { data: runtime, error, reload } = useLoad(createRuntime)
  const route = useHashRoute()

  if (error !== undefined) return <ErrorNotice error={error} onRetry={reload} />
  if (!runtime) return <p role="status">起動中…</p>
  return (
    <RuntimeContext value={runtime}>
      {route.page === "project" ? <ProjectPage key={route.id} id={route.id} /> : <ProjectListPage />}
    </RuntimeContext>
  )
}
