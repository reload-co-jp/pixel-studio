import { processImage, type ProcessedImage, type ProcessOptions } from "../../services/image/process-image"
import { toUserMessage } from "../../shared/errors"

export type WorkerRequest = { png: Uint8Array; options: ProcessOptions }
export type WorkerResponse = { ok: true; value: ProcessedImage } | { ok: false; message: string }

self.onmessage = ({ data }: MessageEvent<WorkerRequest>) => {
  let response: WorkerResponse
  try {
    response = { ok: true, value: processImage(data.png, data.options) }
  } catch (error) {
    response = { ok: false, message: toUserMessage(error) }
  }
  self.postMessage(response)
}
