import { useEffect, useState } from "react"
import { toUserMessage } from "../../shared/errors"
import { useRuntime } from "./use-runtime"

type ImageState = { url?: string; error?: string }

/** プロジェクト内のPNGを<img>で表示できるURLにする。不要になったURLは解放する。 */
export const useImageUrl = (projectId: string, path: string): ImageState => {
  const { repository } = useRuntime()
  const [state, setState] = useState<ImageState>({})

  useEffect(() => {
    let active = true
    let url: string | undefined
    repository.readImage(projectId, path).then(
      (bytes) => {
        if (!active) return
        url = URL.createObjectURL(new Blob([bytes], { type: "image/png" }))
        setState({ url })
      },
      (error: unknown) => {
        if (active) setState({ error: toUserMessage(error) })
      },
    )
    return () => {
      active = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [repository, projectId, path])

  return state
}
