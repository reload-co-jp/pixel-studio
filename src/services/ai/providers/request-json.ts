import { AppError } from "../../../shared/errors"

type Options = {
  fetcher: typeof fetch
  /** エラーの文章に使うサービス名。 */
  service: string
  signal: AbortSignal
  timeout: number
  toError: (response: Response) => Promise<AppError>
}

/** AIサービスを呼び出し、通信の失敗と時間切れを利用者向けのエラーに置き換える。 */
export const requestJson = async (
  url: string,
  init: RequestInit,
  { fetcher, service, signal, timeout, toError }: Options,
): Promise<unknown> => {
  const limit = AbortSignal.timeout(timeout)
  try {
    const response = await fetcher(url, { ...init, signal: AbortSignal.any([signal, limit]) })
    if (!response.ok) throw await toError(response)
    return await response.json()
  } catch (cause) {
    signal.throwIfAborted()
    if (cause instanceof AppError) throw cause
    throw new AppError(
      "ai-failed",
      limit.aborted
        ? `${service}の応答に時間がかかりすぎたため中断しました。再試行してください。`
        : `${service}に接続できませんでした。ネットワーク接続を確認してください。`,
      { cause },
    )
  }
}
