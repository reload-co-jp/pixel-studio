export type AppErrorCode =
  | "not-found"
  | "invalid-path"
  | "invalid-data"
  | "unsupported-version"
  | "invalid-image"
  | "storage-failed"
  | "ai-auth"
  | "ai-failed"

/** messageは利用者にそのまま表示できる文章にする。技術的な原因はcauseに入れる。 */
export class AppError extends Error {
  readonly code: AppErrorCode

  constructor(code: AppErrorCode, message: string, options?: ErrorOptions) {
    super(message, options)
    this.name = "AppError"
    this.code = code
  }
}

export const isAbortError = (error: unknown): boolean =>
  error instanceof DOMException && error.name === "AbortError"

export const toUserMessage = (error: unknown): string =>
  error instanceof AppError
    ? error.message
    : "予期しないエラーが発生しました。もう一度お試しください。"
