import type { TileSize } from "../../domain/asset/asset"
import type { ReferenceImage } from "../../domain/generation/generation"
import type { TileInfo } from "../../domain/tileset/tileset"
import { MAX_REFERENCES } from "../../schemas/generation"
import { runTasks } from "../../shared/run-tasks"
import { describeErrors } from "../ai/describe-errors"
import { enlargeReference } from "../ai/enlarge-reference"
import { buildTilePrompt } from "../ai/prompt/build-tile-prompt"
import type { AiProvider } from "../ai/provider"
import type { ImageProcessor } from "../image/image-processor"

/** Providerの利用上限に達しにくいよう、同時に生成する枚数を抑える。 */
const CONCURRENCY = 3

type Options = {
  provider: AiProvider
  images: Pick<ImageProcessor, "normalizeTile">
  tileSize: TileSize
  info: TileInfo
  /** 生成した画像を入れるマスの番号。 */
  indexes: readonly number[]
  palette: string[]
  projectStyle: string
  instruction: string
  references: readonly ReferenceImage[]
  /** 絵柄を揃えるために見せる、同じタイルセットのタイル。 */
  neighbors: readonly Uint8Array<ArrayBuffer>[]
  signal: AbortSignal
  onTile: (index: number, png: Uint8Array<ArrayBuffer>) => Promise<void>
}

/** 同じ条件のタイルを、指定したマスの数だけ生成する。失敗した番号と理由を返す。 */
export const generateTiles = async ({
  provider,
  images,
  tileSize,
  info,
  indexes,
  palette,
  projectStyle,
  instruction,
  references,
  neighbors,
  signal,
  onTile,
}: Options): Promise<{ failed: number[]; reasons: string[] }> => {
  const used = neighbors.slice(0, Math.max(0, MAX_REFERENCES - references.length))
  const attached = [
    ...references,
    ...used.map((bytes): ReferenceImage => ({ mimeType: "image/png", bytes })),
  ].map(enlargeReference)
  const transparent = info.connection === null
  const prompt = buildTilePrompt(info, {
    tileSize,
    projectStyle,
    palette,
    instruction,
    referenceCount: references.length,
    neighborCount: used.length,
  })
  const failures = await runTasks(
    indexes.map((index) => async () => {
      const png = await provider.generateImage(
        {
          prompt,
          references: attached,
          targetSize: { width: tileSize, height: tileSize },
          transparent,
        },
        signal,
      )
      await onTile(index, await images.normalizeTile(png, { tileSize, transparent, palette }, signal))
    }),
    CONCURRENCY,
    signal,
  )
  return {
    failed: failures.flatMap(({ index }) => indexes[index] ?? []),
    reasons: describeErrors(failures.map(({ error }) => error)),
  }
}
