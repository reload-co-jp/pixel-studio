import { toUserMessage } from "../../shared/errors"
import { button, notice, stack } from "../styles/common.css"

export const ErrorNotice = ({ error, onRetry }: { error: unknown; onRetry: () => void }) => (
  <div role="alert" className={`${notice.error} ${stack}`}>
    <p>{toUserMessage(error)}</p>
    <div>
      <button type="button" className={button.normal} onClick={onRetry}>
        再試行
      </button>
    </div>
  </div>
)

/** 一部のファイルだけ読み込めなかったことを伝える。 */
export const IssueList = ({ issues }: { issues: string[] }) =>
  issues.length > 0 && (
    <div role="alert" className={notice.error}>
      <p>読み込めなかったデータがあります。ファイルは変更していません。</p>
      <ul>
        {issues.map((issue) => (
          <li key={issue}>{issue}</li>
        ))}
      </ul>
    </div>
  )
