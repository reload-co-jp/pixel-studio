import type { Animation } from "../../domain/animation/animation"
import { runTasks } from "../../shared/run-tasks"
import { describeErrors } from "../ai/describe-errors"
import { enlargeReference } from "../ai/enlarge-reference"
import { buildFramePrompt, type FramePromptContext } from "../ai/prompt/build-frame-prompt"
import type { AiProvider } from "../ai/provider"
import type { ImageProcessor } from "../image/image-processor"

/** Providerの利用上限に達しにくいよう、同時に生成する枚数を抑える。 */
const CONCURRENCY = 3

type Options = {
  provider: AiProvider
  images: Pick<ImageProcessor, "normalizeFrame">
  animation: Animation
  /** 生成するフレームの番号。 */
  indexes: readonly number[]
  basePng: Uint8Array<ArrayBuffer>
  context: FramePromptContext
  signal: AbortSignal
  onFrame: (index: number, png: Uint8Array<ArrayBuffer>) => Promise<void>
}

/** 基準画像から各フレームを生成し、サイズ・配色・位置を揃える。失敗した番号と理由を返す。 */
export const generateFrames = async ({
  provider,
  images,
  animation,
  indexes,
  basePng,
  context,
  signal,
  onFrame,
}: Options): Promise<{ failed: number[]; reasons: string[] }> => {
  const reference = enlargeReference({ mimeType: "image/png", bytes: basePng })
  const failures = await runTasks(
    indexes.map((index) => async () => {
      const png = await provider.generateImage(
        {
          prompt: buildFramePrompt(animation, index, context),
          references: [reference],
          targetSize: animation.canvas,
          transparent: context.transparent,
        },
        signal,
      )
      await onFrame(index, await images.normalizeFrame(png, basePng, signal))
    }),
    CONCURRENCY,
    signal,
  )
  return {
    failed: failures.flatMap(({ index }) => indexes[index] ?? []),
    reasons: describeErrors(failures.map(({ error }) => error)),
  }
}
