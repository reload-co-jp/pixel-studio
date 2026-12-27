import type { Animation } from "../../domain/animation/animation"
import type { FramePromptContext } from "../../services/ai/prompt/build-frame-prompt"
import type { AiProvider } from "../../services/ai/provider"
import { generateFrames } from "../../services/animation/generate-frames"
import { type IndexedJob, useIndexedJob } from "./use-indexed-job"
import { useRuntime } from "./use-runtime"

export type FrameJob = IndexedJob & {
  provider: AiProvider
  animation: Animation
  basePng: Uint8Array<ArrayBuffer>
  context: FramePromptContext
}

/** フレームを生成し、1枚できるごとに保存する。 */
export const useFrameGeneration = (
  projectId: string,
  characterId: string,
  onUpdate: (animation: Animation) => void,
) => {
  const { animations, images } = useRuntime()
  return useIndexedJob<FrameJob>((job, signal, onDone) =>
    generateFrames({
      ...job,
      images,
      signal,
      onFrame: async (index, png) => {
        const key = { projectId, characterId, id: job.animation.id }
        onUpdate(await animations.addFrameImage(key, index, png))
        onDone(index)
      },
    }),
  )
}
