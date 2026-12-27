import { AppError, isAbortError, toUserMessage } from "../../shared/errors"
import { readPngSize } from "../image/png-info"
import type { Size } from "../../domain/asset/asset"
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
  const results = await Promise.allSettled(
    Array.from({ length: count }, async () => {
      const png = await provider.generateImage(request, signal)
      const size = readPngSize(png)
      const task = queue.then(() => onCandidate(png, size))
      queue = task.catch(() => undefined)
      await task
    }),
  )
  const errors = results.flatMap((result): unknown[] =>
    result.status === "rejected" && !isAbortError(result.reason) ? [result.reason] : [],
  )
  return {
    failed: errors.length,
    reasons: [
      ...new Set(
        errors.map((error) =>
          error instanceof AppError && error.code === "invalid-image"
            ? "AIがPNGではない画像を返しました。再試行してください。"
            : toUserMessage(error),
        ),
      ),
    ],
  }
}
