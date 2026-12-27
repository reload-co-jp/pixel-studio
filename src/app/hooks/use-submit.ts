import { useState } from "react"
import { toUserMessage } from "../../shared/errors"

/** 保存などの操作の実行状態。実行中の二重送信を防ぎ、失敗時の文言を保持する。 */
export const useSubmit = (): {
  busy: boolean
  error: string | undefined
  submit: (operate: () => Promise<void>) => Promise<void>
} => {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()

  const submit = async (operate: () => Promise<void>): Promise<void> => {
    if (busy) return
    setBusy(true)
    setError(undefined)
    try {
      await operate()
    } catch (cause) {
      setError(toUserMessage(cause))
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, submit }
}
