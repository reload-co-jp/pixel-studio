import { createContext, useContext } from "react"
import type { Runtime } from "../../infrastructure/runtime/runtime"

export const RuntimeContext = createContext<Runtime | undefined>(undefined)

/** 保存先を変えた後に、Runtimeを作り直す。 */
export const ReloadRuntimeContext = createContext<() => void>(() => undefined)
export const useReloadRuntime = (): (() => void) => useContext(ReloadRuntimeContext)

export const useRuntime = (): Runtime => {
  const runtime = useContext(RuntimeContext)
  if (!runtime) throw new Error("RuntimeContext is missing")
  return runtime
}
