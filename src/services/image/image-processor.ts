import type { ProcessedImage, ProcessOptions } from "./process-image"

/** UIスレッドを止めずに画像処理を行う窓口。 */
export type ImageProcessor = {
  process(png: Uint8Array, options: ProcessOptions, signal: AbortSignal): Promise<ProcessedImage>
}
