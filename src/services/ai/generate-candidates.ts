import type { Size } from "../../domain/asset/asset"
import { runTasks } from "../../shared/run-tasks"
import { readPngSize } from "../image/png-info"
import { describeErrors } from "./describe-errors"
import type { AiProvider, ImageRequest } from "./provider"

type Options = {
  provider: AiProvider
  request: ImageRequest
  count: number
  signal: AbortSignal
  /** 1枚届くたびに、届いた順に1件ずつ呼ぶ。 */
  onCandidate: (png: Uint8Array<ArrayBuffer>, size: Size) => Promise<void>
}

/**
 * 候補を並行して生成する。一部が失敗・キャンセルされても、完成した候補は残す。
 * 戻り値は失敗した枚数と、その理由。
 */
export const generateCandidates = async ({
  provider,
  request,
  count,
  signal,
  onCandidate,
}: Options): Promise<{ failed: number; reasons: string[] }> => {
  let queue: Promise<unknown> = Promise.resolve()
  const generate = async (): Promise<void> => {
    const png = await provider.generateImage(request, signal)
    const size = readPngSize(png)
    const task = queue.then(() => onCandidate(png, size))
    queue = task.catch(() => undefined)
    await task
  }
  const failures = await runTasks(
    Array.from({ length: count }, () => generate),
    count,
    signal,
  )
  return { failed: failures.length, reasons: describeErrors(failures.map(({ error }) => error)) }
}
