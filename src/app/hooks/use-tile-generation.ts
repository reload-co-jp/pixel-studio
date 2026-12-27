import type { TileSize } from "../../domain/asset/asset"
import type { ReferenceImage } from "../../domain/generation/generation"
import type { TileInfo } from "../../domain/tileset/tileset"
import type { TilesetContents, TilesetKey } from "../../infrastructure/storage/tileset-repository"
import type { AiProvider } from "../../services/ai/provider"
import { generateTiles } from "../../services/tileset/generate-tiles"
import { type IndexedJob, useIndexedJob } from "./use-indexed-job"
import { useRuntime } from "./use-runtime"

export type TileJob = IndexedJob & {
  provider: AiProvider
  tileSize: TileSize
  info: TileInfo
  palette: string[]
  projectStyle: string
  instruction: string
  references: readonly ReferenceImage[]
  neighbors: readonly Uint8Array<ArrayBuffer>[]
}

/** タイルを生成し、1枚できるごとにアトラスへ保存する。 */
export const useTileGeneration = (
  key: TilesetKey,
  onUpdate: (contents: TilesetContents) => void,
) => {
  const { tilesets, images } = useRuntime()
  return useIndexedJob<TileJob>((job, signal, onDone) =>
    generateTiles({
      ...job,
      images,
      signal,
      onTile: async (index, png) => {
        onUpdate(await tilesets.addTileImage(key, index, png, job.info))
        onDone(index)
      },
    }),
  )
}
