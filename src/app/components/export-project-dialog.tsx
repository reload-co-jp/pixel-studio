import { useRuntime } from "../hooks/use-runtime"
import { muted } from "../styles/common.css"
import { FormDialog } from "./form-dialog"

type Props = {
  projectId: string
  onSaved: (message: string) => void
  onClose: () => void
}

export const ExportProjectDialog = ({ projectId, onSaved, onClose }: Props) => {
  const { archive, exporter } = useRuntime()
  return (
    <FormDialog
      title="ZIPで書き出す"
      submitLabel="書き出す"
      cancellable
      onSubmit={async (signal) => {
        const file = await archive.pack(projectId, signal)
        signal.throwIfAborted()
        const message = await exporter.saveAs(file)
        if (message !== undefined && !signal.aborted) onSaved(message)
      }}
      onClose={onClose}
    >
      <p>すべての素材・アニメーション・タイルセット・生成履歴を、1つのZIPにまとめます。</p>
      <p className={muted}>
        生成履歴には、プロンプトと参考画像が含まれます。APIキーは含まれません。
      </p>
    </FormDialog>
  )
}
