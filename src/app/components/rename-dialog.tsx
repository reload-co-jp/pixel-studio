import { useState } from "react"
import { field, input } from "../styles/common.css"
import { FormDialog } from "./form-dialog"

type Props = {
  initialName: string
  onSubmit: (name: string) => Promise<void>
  onClose: () => void
}

export const RenameDialog = ({ initialName, onSubmit, onClose }: Props) => {
  const [name, setName] = useState(initialName)
  return (
    <FormDialog
      title="素材名を変更"
      submitLabel="変更"
      canSubmit={name.trim() !== ""}
      onSubmit={() => onSubmit(name)}
      onClose={onClose}
    >
      <label className={field}>
        素材名
        <input
          className={input}
          value={name}
          maxLength={100}
          required
          onChange={(event) => setName(event.target.value)}
        />
      </label>
    </FormDialog>
  )
}
