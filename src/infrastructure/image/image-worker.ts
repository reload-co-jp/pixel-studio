import { IMAGE_TASKS } from "../../services/image/image-processor"
import { toUserMessage } from "../../shared/errors"

export type WorkerRequest = { name: keyof typeof IMAGE_TASKS; args: unknown[] }
export type WorkerResponse = { ok: true; value: unknown } | { ok: false; message: string }

self.onmessage = ({ data }: MessageEvent<WorkerRequest>) => {
  let response: WorkerResponse
  try {
    // 引数の型は、送信側のImageProcessorが保証する。
    const task = IMAGE_TASKS[data.name] as (...args: unknown[]) => unknown
    response = { ok: true, value: task(...data.args) }
  } catch (error) {
    response = { ok: false, message: toUserMessage(error) }
  }
  self.postMessage(response)
}
