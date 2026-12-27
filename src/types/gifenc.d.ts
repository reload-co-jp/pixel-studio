// gifencは型定義を含まないため、使用する範囲だけを宣言する。
declare module "gifenc" {
  type FrameOptions = {
    palette?: number[][]
    transparent?: boolean
    transparentIndex?: number
    /** ミリ秒。GIFの仕様により10ミリ秒単位に丸められる。 */
    delay?: number
    /** -1は1回だけ、0は無限に再生する。 */
    repeat?: number
    /** 2は、次のフレームの前に背景へ戻す。 */
    dispose?: number
  }
  export const GIFEncoder: () => {
    writeFrame(index: Uint8Array, width: number, height: number, options?: FrameOptions): void
    finish(): void
    bytes(): Uint8Array
  }
}
