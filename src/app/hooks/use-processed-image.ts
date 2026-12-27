import { useEffect, useState } from "react"
import type { ProcessedImage, ProcessOptions } from "../../services/image/process-image"
import { toUserMessage } from "../../shared/errors"
import { useRuntime } from "./use-runtime"

const DELAY = 200

type State = { options?: ProcessOptions; result?: ProcessedImage; error?: string }

/**
 * 条件を変えるたびに画像を処理し直す。前の処理は中断する。
 * optionsは、内容が変わったときだけ別のオブジェクトにして渡す。undefinedの間は処理しない。
 */
export const useProcessedImage = (png: Uint8Array, options: ProcessOptions | undefined) => {
  const { images } = useRuntime()
  const [state, setState] = useState<State>({})

  useEffect(() => {
    if (!options) return
    const controller = new AbortController()
    const { signal } = controller
    // 入力やスライダー操作の途中では処理を始めない。
    const timer = setTimeout(() => {
      images.processImage(png, options, signal).then(
        (result) => {
          if (!signal.aborted) setState({ options, result })
        },
        (error: unknown) => {
          if (!signal.aborted) setState({ options, error: toUserMessage(error) })
        },
      )
    }, DELAY)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [images, png, options])

  /** falseの間、resultは古い条件の結果なので保存してはいけない。 */
  const current = options !== undefined && state.options === options
  return { result: state.result, error: state.error, current }
}
