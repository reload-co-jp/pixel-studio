import type { IndexedJob, JobState } from "../hooks/use-indexed-job"
import { progress } from "../pages/generate-page.css"
import { button, notice, stack } from "../styles/common.css"

type Props<Job extends IndexedJob> = JobState<Job> & {
  /** 失敗した対象の説明。例：「待機」のフレーム1、2 */
  describe: (job: Job) => string
  onRetry: (job: Job) => void
}

export const JobStatus = <Job extends IndexedJob>({
  running,
  failure,
  describe,
  onRetry,
}: Props<Job>) => {
  if (running) {
    const total = running.job.indexes.length
    const done = total - running.pending.length
    return (
      <div role="status" className={stack}>
        <p>
          生成中… {done}/{total}枚完了
        </p>
        <progress className={progress} value={done} max={total} />
        <div>
          <button
            type="button"
            className={button.normal}
            onClick={() => running.controller.abort()}
          >
            生成をキャンセル
          </button>
        </div>
      </div>
    )
  }
  return (
    failure && (
      <div role="alert" className={`${notice.error} ${stack}`}>
        <div>
          <p>{describe(failure.retry)}の生成に失敗しました。</p>
          {failure.reasons.map((reason) => (
            <p key={reason}>{reason}</p>
          ))}
        </div>
        <div>
          <button type="button" className={button.normal} onClick={() => onRetry(failure.retry)}>
            失敗した分を再試行
          </button>
        </div>
      </div>
    )
  )
}
