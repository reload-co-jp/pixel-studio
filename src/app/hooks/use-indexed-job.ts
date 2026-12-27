import { useState } from "react"
import { toUserMessage } from "../../shared/errors"
import { useUnloadWarning } from "./use-unload-warning"

/** 番号を付けた複数の画像を生成する処理。 */
export type IndexedJob = { indexes: readonly number[] }

type Execute<Job> = (
  job: Job,
  signal: AbortSignal,
  onDone: (index: number) => void,
) => Promise<{ failed: number[]; reasons: string[] }>

export type JobState<Job extends IndexedJob> = {
  /** pendingは、まだ終わっていない番号。 */
  running?: { job: Job; pending: readonly number[]; controller: AbortController }
  /** 失敗した分だけを再試行できるよう、番号を絞った内容を持つ。 */
  failure?: { reasons: string[]; retry: Job }
}

/**
 * 生成の進み具合と失敗を管理する。
 * 料金のかかった結果を失わないよう、画面を離れても中断せず、キャンセル操作でだけ止める。
 */
export const useIndexedJob = <Job extends IndexedJob>(execute: Execute<Job>) => {
  const [state, setState] = useState<JobState<Job>>({})
  useUnloadWarning(state.running !== undefined)

  const start = async (job: Job): Promise<void> => {
    const controller = new AbortController()
    let pending = job.indexes
    setState({ running: { job, pending, controller } })
    try {
      const { failed, reasons } = await execute(job, controller.signal, (index) => {
        pending = pending.filter((value) => value !== index)
        setState({ running: { job, pending, controller } })
      })
      setState(failed.length > 0 ? { failure: { reasons, retry: { ...job, indexes: failed } } } : {})
    } catch (error) {
      setState({ failure: { reasons: [toUserMessage(error)], retry: job } })
    }
  }

  return { ...state, start, clear: () => setState({}) }
}
