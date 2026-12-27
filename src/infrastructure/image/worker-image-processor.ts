import type { ImageProcessor } from "../../services/image/image-processor"
import { AppError } from "../../shared/errors"
import type { WorkerRequest, WorkerResponse } from "./image-worker"

/** 処理ごとにWorkerを作り、キャンセル時はWorkerごと停止する。 */
const run = (request: WorkerRequest, signal: AbortSignal): Promise<unknown> =>
  new Promise((resolve, reject) => {
    signal.throwIfAborted()
    const worker = new Worker(new URL("./image-worker.ts", import.meta.url), { type: "module" })
    const abort = (): void => {
      worker.terminate()
      reject(signal.reason)
    }
    const finish = (): void => {
      signal.removeEventListener("abort", abort)
      worker.terminate()
    }
    signal.addEventListener("abort", abort, { once: true })
    worker.onmessage = ({ data }: MessageEvent<WorkerResponse>) => {
      finish()
      if (data.ok) resolve(data.value)
      else reject(new AppError("invalid-image", data.message))
    }
    worker.onerror = (event) => {
      finish()
      reject(
        new AppError("invalid-image", "処理を実行できませんでした。データが大きすぎる可能性があります。", { cause: event.error }),
      )
    }
    worker.postMessage(request)
  })

const delegate =
  <Name extends keyof ImageProcessor>(name: Name): ImageProcessor[Name] =>
  // 引数の最後だけがsignalで、残りをWorkerに渡す。
  ((...args: unknown[]) =>
    run({ name, args: args.slice(0, -1) }, args.at(-1) as AbortSignal)) as ImageProcessor[Name]

export const createWorkerImageProcessor = (): ImageProcessor => ({
  processImage: delegate("processImage"),
  normalizeFrame: delegate("normalizeFrame"),
  checkFrames: delegate("checkFrames"),
  exportGif: delegate("exportGif"),
  exportSpriteSheet: delegate("exportSpriteSheet"),
  normalizeTile: delegate("normalizeTile"),
  putTile: delegate("putTile"),
  addRow: delegate("addRow"),
  inspectTileset: delegate("inspectTileset"),
  packArchive: delegate("packArchive"),
  unpackArchive: delegate("unpackArchive"),
})
