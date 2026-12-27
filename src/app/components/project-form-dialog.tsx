import { useState } from "react"
import type { ProjectInput } from "../../domain/project/project"
import { field, input } from "../styles/common.css"
import { FormDialog } from "./form-dialog"

type Props = {
  title: string
  submitLabel: string
  initial?: ProjectInput
  onSubmit: (input: ProjectInput) => Promise<void>
  onClose: () => void
}

export const ProjectFormDialog = ({
  title,
  submitLabel,
  initial = { name: "", description: "" },
  onSubmit,
  onClose,
}: Props) => {
  const [name, setName] = useState(initial.name)
  const [description, setDescription] = useState(initial.description)

  return (
    <FormDialog
      title={title}
      submitLabel={submitLabel}
      canSubmit={name.trim() !== ""}
      onSubmit={() => onSubmit({ name, description })}
      onClose={onClose}
    >
      <label className={field}>
        プロジェクト名
        <input
          className={input}
          value={name}
          maxLength={100}
          required
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <label className={field}>
        説明（任意）
        <textarea
          className={input}
          rows={4}
          value={description}
          maxLength={2000}
          onChange={(event) => setDescription(event.target.value)}
        />
      </label>
    </FormDialog>
  )
}
