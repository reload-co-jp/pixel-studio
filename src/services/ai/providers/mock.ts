import type { AiProvider } from "../provider"

export type MockResult = Uint8Array<ArrayBuffer> | Error

/** 実APIを呼ばずに流れを検証するためのProvider。呼び出しごとに結果を順番に返す。 */
export const createMockProvider = (results: MockResult[]): AiProvider => {
  const queue = [...results]
  return {
    async generateImage(_, signal) {
      signal.throwIfAborted()
      const result = queue.shift()
      if (!result) throw new Error("no mock result")
      if (result instanceof Error) throw result
      return result
    },
    async verify() {},
  }
}

/** サイズだけを読み取れる、画素データのないPNG。 */
export const createMockPng = (width: number, height: number): Uint8Array<ArrayBuffer> => {
  const bytes = new Uint8Array(33)
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52])
  const view = new DataView(bytes.buffer)
  view.setUint32(16, width)
  view.setUint32(20, height)
  return bytes
}
