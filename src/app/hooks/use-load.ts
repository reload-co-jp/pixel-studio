import { useCallback, useEffect, useState } from "react"

type LoadState<T> = { data: T | undefined; error: unknown; loading: boolean }

/**
 * 非同期の読み込み。loadはuseCallbackで固定して渡し、読み込む対象を変えるときはkeyで画面ごと作り直す。
 * 再読み込みと画面を離れたときに、進行中の処理をキャンセルする。
 */
export const useLoad = <T>(
  load: (signal: AbortSignal) => Promise<T>,
): LoadState<T> & { reload: () => void } => {
  const [state, setState] = useState<LoadState<T>>({
    data: undefined,
    error: undefined,
    loading: true,
  })
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    load(signal).then(
      (data) => {
        if (!signal.aborted) setState({ data, error: undefined, loading: false })
      },
      (error: unknown) => {
        if (!signal.aborted) setState((previous) => ({ ...previous, error, loading: false }))
      },
    )
    return () => controller.abort()
  }, [load, revision])

  const reload = useCallback(() => {
    setState((previous) => ({ ...previous, loading: true }))
    setRevision((value) => value + 1)
  }, [])
  return { ...state, reload }
}
