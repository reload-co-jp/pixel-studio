import { useEffect, useState } from "react"
import type { ReferenceImage } from "../../domain/generation/generation"

/** メモリ上の画像を<img>で表示できるURLにする。 */
export const useObjectUrl = ({ bytes, mimeType }: ReferenceImage): string | undefined => {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    const created = URL.createObjectURL(new Blob([bytes], { type: mimeType }))
    // URLは解放が必要な外部資源なので、描画中ではなくeffectで作る。
    // oxlint-disable-next-line react/set-state-in-effect
    setUrl(created)
    return () => URL.revokeObjectURL(created)
  }, [bytes, mimeType])
  return url
}
