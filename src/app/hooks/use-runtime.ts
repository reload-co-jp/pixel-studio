import { createContext, useContext } from "react"
import type { Runtime } from "../../infrastructure/runtime/runtime"

export const RuntimeContext = createContext<Runtime | undefined>(undefined)

export const useRuntime = (): Runtime => {
  const runtime = useContext(RuntimeContext)
  if (!runtime) throw new Error("RuntimeContext is missing")
  return runtime
}
