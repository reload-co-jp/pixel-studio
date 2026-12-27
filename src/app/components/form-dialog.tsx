import { type ReactNode, useEffect, useId, useRef } from "react"
import { useSubmit } from "../hooks/use-submit"
import { button, notice, stack } from "../styles/common.css"
import * as styles from "./dialog.css"

type Props = {
  title: string
  submitLabel: string
  danger?: boolean
  canSubmit?: boolean
  /** trueなら実行中もキャンセルでき、onSubmitに渡したsignalを中断する。 */
  cancellable?: boolean
  children: ReactNode
  /** 成功したら呼び出し側でダイアログを閉じる。失敗時は入力を保ったまま再試行できる。 */
  onSubmit: (signal: AbortSignal) => Promise<void>
  onClose: () => void
}

export const FormDialog = ({
  title,
  submitLabel,
  danger = false,
  canSubmit = true,
  cancellable = false,
  children,
  onSubmit,
  onClose,
}: Props) => {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const { busy, error, submit } = useSubmit()
  const controller = useRef<AbortController>(undefined)
  const locked = busy && !cancellable
  const cancel = (): void => {
    if (locked) return
    controller.current?.abort()
    onClose()
  }

  useEffect(() => {
    const element = ref.current
    element?.showModal()
    return () => element?.close()
  }, [])

  return (
    <dialog
      ref={ref}
      className={styles.dialog}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault()
        cancel()
      }}
    >
      <form
        className={stack}
        onSubmit={(event) => {
          event.preventDefault()
          const { signal } = (controller.current = new AbortController())
          void submit(() => onSubmit(signal))
        }}
      >
        <h2 id={titleId}>{title}</h2>
        {children}
        {error && (
          <p role="alert" className={notice.error}>
            {error}
          </p>
        )}
        <div className={styles.actions}>
          <button type="button" className={button.normal} disabled={locked} onClick={cancel}>
            キャンセル
          </button>
          <button
            type="submit"
            className={danger ? button.danger : button.primary}
            disabled={busy || !canSubmit}
          >
            {busy ? "処理中…" : submitLabel}
          </button>
        </div>
      </form>
    </dialog>
  )
}
