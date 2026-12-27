import type { ImageProcessor } from "../../services/image/image-processor"
import { AppError } from "../../shared/errors"
import type { WorkerRequest, WorkerResponse } from "./image-worker"

/** 処理ごとにWorkerを作り、キャンセル時はWorkerごと停止する。 */
export const createWorkerImageProcessor = (): ImageProcessor => ({
  process(png, options, signal) {
    return new Promise((resolve, reject) => {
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
          new AppError("invalid-image", "画像処理を実行できませんでした。", { cause: event.error }),
        )
      }
      const request: WorkerRequest = { png, options }
      worker.postMessage(request)
    })
  },
})
