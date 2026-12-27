import { useState } from "react"
import type { Project } from "../../domain/project/project"
import { projectHref } from "../hooks/use-hash-route"
import { useRuntime } from "../hooks/use-runtime"
import { field, input, muted, notice } from "../styles/common.css"
import { FormDialog } from "./form-dialog"

const MAX_NAMES = 5

export const ImportProjectDialog = ({ onClose }: { onClose: () => void }) => {
  const { archive } = useRuntime()
  const [file, setFile] = useState<File>()
  const [result, setResult] = useState<{ project: Project; skipped: string[] }>()
  const open = ({ id }: Project): void => {
    window.location.hash = projectHref(id)
  }

  if (result) {
    const { project, skipped } = result
    return (
      <FormDialog
        key="result"
        title="読み込みました"
        submitLabel="開く"
        onSubmit={async () => open(project)}
        onClose={onClose}
      >
        <div className={notice.error}>
          <p>プロジェクトのデータではないファイルを{skipped.length}件、取り込みませんでした。</p>
          <ul>
            {skipped.slice(0, MAX_NAMES).map((name) => (
              <li key={name}>{name}</li>
            ))}
          </ul>
        </div>
      </FormDialog>
    )
  }
  return (
    <FormDialog
      title="ZIPを読み込む"
      submitLabel="読み込む"
      canSubmit={file !== undefined}
      cancellable
      onSubmit={async (signal) => {
        if (!file) return
        const zip = new Uint8Array(await file.arrayBuffer())
        const imported = await archive.unpack(zip, signal)
        if (imported.skipped.length > 0) setResult(imported)
        else open(imported.project)
      }}
      onClose={onClose}
    >
      <label className={field}>
        プロジェクトのZIPファイル
        <input
          className={input}
          type="file"
          accept="application/zip,.zip"
          onChange={(event) => setFile(event.target.files?.[0])}
        />
      </label>
      <p className={muted}>
        新しいプロジェクトとして追加します。同じプロジェクトがあっても上書きしません。
      </p>
    </FormDialog>
  )
}
