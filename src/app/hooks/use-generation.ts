import { useEffect, useState } from "react"
import type { Generation, GenerationInput, ReferenceImage } from "../../domain/generation/generation"
import { enlargeReference } from "../../services/ai/enlarge-reference"
import { generateCandidates } from "../../services/ai/generate-candidates"
import type { AiProvider } from "../../services/ai/provider"
import { toUserMessage } from "../../shared/errors"
import { useRuntime } from "./use-runtime"

export type GenerationJob = {
  provider: AiProvider
  engine: Pick<Generation, "provider" | "model">
  input: GenerationInput
  prompt: string
  references: ReferenceImage[]
  count: number
}

type State = {
  running?: { done: number; total: number; controller: AbortController }
  generation?: Generation
  /** 失敗した分だけを再試行できるよう、枚数を減らした内容を持つ。 */
  failure?: { reasons: string[]; retry: GenerationJob }
}

/**
 * 候補を生成し、1枚完成するごとに履歴へ保存する。
 * 料金のかかった結果を失わないよう、画面を離れても中断せず、キャンセル操作でだけ止める。
 */
export const useGeneration = (projectId: string) => {
  const { generations } = useRuntime()
  const [state, setState] = useState<State>({})
  const running = state.running !== undefined

  useEffect(() => {
    if (!running) return
    const warn = (event: BeforeUnloadEvent): void => event.preventDefault()
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [running])

  const start = async (job: GenerationJob): Promise<void> => {
    const { provider, engine, input, prompt, references, count } = job
    const controller = new AbortController()
    setState({ running: { done: 0, total: count, controller } })
    try {
      const enlarged = references.map(enlargeReference)
      const { id } = await generations.create(projectId, input, engine, references)
      let done = 0
      const { failed, reasons } = await generateCandidates({
        provider,
        request: {
          prompt,
          references: enlarged,
          targetSize: input.targetSize,
          transparent: input.transparent,
        },
        count,
        signal: controller.signal,
        onCandidate: async (png, size) => {
          const generation = await generations.addCandidate(projectId, id, png, size)
          done += 1
          setState({ running: { done, total: count, controller }, generation })
        },
      })
      if (done === 0) await generations.remove(projectId, id)
      setState(({ generation }) => ({
        ...(generation && { generation }),
        ...(failed > 0 && { failure: { reasons, retry: { ...job, count: failed } } }),
      }))
    } catch (error) {
      setState(({ generation }) => ({
        ...(generation && { generation }),
        failure: { reasons: [toUserMessage(error)], retry: job },
      }))
    }
  }

  return {
    ...state,
    start,
    show: (generation: Generation | undefined) => setState(generation ? { generation } : {}),
  }
}
