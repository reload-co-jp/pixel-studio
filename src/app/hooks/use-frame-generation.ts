import { useState } from "react"
import type { Animation } from "../../domain/animation/animation"
import type { FramePromptContext } from "../../services/ai/prompt/build-frame-prompt"
import type { AiProvider } from "../../services/ai/provider"
import { generateFrames } from "../../services/animation/generate-frames"
import { toUserMessage } from "../../shared/errors"
import { useRuntime } from "./use-runtime"
import { useUnloadWarning } from "./use-unload-warning"

export type FrameJob = {
  provider: AiProvider
  animation: Animation
  indexes: readonly number[]
  basePng: Uint8Array<ArrayBuffer>
  context: FramePromptContext
}

type State = {
  running?: {
    animationId: string
    /** まだ終わっていないフレームの番号。 */
    pending: readonly number[]
    total: number
    controller: AbortController
  }
  failure?: { reasons: string[]; retry: FrameJob }
}

/**
 * フレームを生成し、1枚できるごとに保存する。
 * 画面を離れても中断せず、キャンセル操作でだけ止める。
 */
export const useFrameGeneration = (
  projectId: string,
  characterId: string,
  onUpdate: (animation: Animation) => void,
) => {
  const { animations, images } = useRuntime()
  const [state, setState] = useState<State>({})
  useUnloadWarning(state.running !== undefined)

  const start = async (job: FrameJob): Promise<void> => {
    const { animation, indexes } = job
    const controller = new AbortController()
    const running = { animationId: animation.id, total: indexes.length, controller }
    let pending = indexes
    setState({ running: { ...running, pending } })
    try {
      const { failed, reasons } = await generateFrames({
        ...job,
        images,
        signal: controller.signal,
        onFrame: async (index, png) => {
          const key = { projectId, characterId, id: animation.id }
          onUpdate(await animations.addFrameImage(key, index, png))
          pending = pending.filter((value) => value !== index)
          setState({ running: { ...running, pending } })
        },
      })
      setState(failed.length > 0 ? { failure: { reasons, retry: { ...job, indexes: failed } } } : {})
    } catch (error) {
      setState({ failure: { reasons: [toUserMessage(error)], retry: job } })
    }
  }

  return { ...state, start, clear: () => setState({}) }
}
