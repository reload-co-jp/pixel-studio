import { isAbortError } from "./errors"

/**
 * 複数の処理を、同時実行数を抑えて最後まで実行する。一部が失敗しても残りを続ける。
 * 中断後は新しい処理を始めない。戻り値は失敗した処理の番号と原因で、中断は含まない。
 */
export const runTasks = async (
  tasks: readonly (() => Promise<void>)[],
  limit: number,
  signal: AbortSignal,
): Promise<{ index: number; error: unknown }[]> => {
  const failures: { index: number; error: unknown }[] = []
  const pending = tasks.entries()
  const work = async (): Promise<void> => {
    for (const [index, task] of pending) {
      if (signal.aborted) return
      try {
        await task()
      } catch (error) {
        if (!isAbortError(error)) failures.push({ index, error })
      }
    }
  }
  await Promise.all(Array.from({ length: limit }, work))
  return failures.toSorted((a, b) => a.index - b.index)
}
