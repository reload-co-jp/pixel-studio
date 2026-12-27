import { useCallback, useMemo } from "react"
import type { Animation } from "../../domain/animation/animation"
import type { FrameWarning } from "../../services/animation/check-frames"
import type { FrameSource } from "../../services/animation/compose"
import { useLoad } from "./use-load"
import { useRuntime } from "./use-runtime"

export type LoadedFrames = {
  sources: (FrameSource | null)[]
  bitmaps: (ImageBitmap | null)[]
  warnings: FrameWarning[][]
}

/** アニメーションの全フレームを読み込み、基準画像と比べて検証する。 */
export const useFrameImages = (
  projectId: string,
  animation: Animation,
  basePng: Uint8Array,
): { data: LoadedFrames | undefined; error: unknown; reload: () => void } => {
  const { repository, images } = useRuntime()
  // 名前やFPSの変更では読み込み直さないよう、フレームの内容だけを比べる。
  const frameKey = JSON.stringify(animation.frames)
  const frames = useMemo((): Animation["frames"] => JSON.parse(frameKey), [frameKey])
  return useLoad(
    useCallback(
      async (signal) => {
        const sources = await Promise.all(
          frames.map(async ({ image, offsetX, offsetY }) =>
            image === null
              ? null
              : { png: await repository.readImage(projectId, image), offsetX, offsetY },
          ),
        )
        const bitmaps = await Promise.all(
          sources.map(
            (source) =>
              source && createImageBitmap(new Blob([source.png], { type: "image/png" })),
          ),
        )
        return { sources, bitmaps, warnings: await images.checkFrames(basePng, sources, signal) }
      },
      [repository, images, projectId, frames, basePng],
    ),
  )
}
