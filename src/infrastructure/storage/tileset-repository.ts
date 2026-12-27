import { ASSET_LAYOUT, assetDirectory } from "../../domain/asset/asset"
import {
  type Tile,
  tileImagePath,
  type TileInfo,
  type Tileset,
  tilesetGrid,
} from "../../domain/tileset/tileset"
import { tilesetSchema } from "../../schemas/asset"
import type { ImageProcessor } from "../../services/image/image-processor"
import { AppError } from "../../shared/errors"
import { projectRoot, readDocument, writeDocument } from "./documents"
import type { StorageAdapter } from "./storage-adapter"

export type TilesetKey = { projectId: string; id: string }
export type TilesetContents = { tileset: Tileset; atlas: Uint8Array<ArrayBuffer> }

export type TilesetRepository = {
  load(key: TilesetKey): Promise<TilesetContents>
  /** 画像を追加してアトラスに反映する。以前の画像も残す。 */
  addTileImage(
    key: TilesetKey,
    index: number,
    png: Uint8Array,
    info: TileInfo,
  ): Promise<TilesetContents>
  /** 以前の画像に戻す。 */
  selectTileImage(key: TilesetKey, index: number, image: string): Promise<TilesetContents>
  updateTile(
    key: TilesetKey,
    index: number,
    info: Pick<TileInfo, "category" | "connection">,
  ): Promise<TilesetContents>
  addRow(key: TilesetKey): Promise<TilesetContents>
}

export const createTilesetRepository = (
  storage: StorageAdapter,
  images: Pick<ImageProcessor, "putTile" | "addRow">,
  now: () => Date = () => new Date(),
): TilesetRepository => {
  // アトラスは1枚の画像なので、同時に届いたタイルで上書きし合わないよう順番に行う。
  let queue: Promise<unknown> = Promise.resolve()
  const serialize = <T>(operate: () => Promise<T>): Promise<T> => {
    const task = queue.then(operate)
    queue = task.catch(() => undefined)
    return task
  }
  // 途中で止めるとアトラスとJSONが食い違うため、保存中の画像処理は中断しない。
  const { signal } = new AbortController()

  const absolute = ({ projectId }: TilesetKey, path: string): string =>
    `${projectRoot(projectId)}/${path}`
  const jsonPath = (key: TilesetKey): string =>
    absolute(key, `${assetDirectory("tileset", key.id)}/${ASSET_LAYOUT.tileset.json}`)

  const load = async (key: TilesetKey): Promise<TilesetContents> => {
    const path = jsonPath(key)
    const tileset = await readDocument(storage, tilesetSchema, path)
    if (tileset.id !== key.id) {
      throw new AppError("invalid-data", `${path} のidがフォルダー名と一致しません。`)
    }
    return { tileset, atlas: await storage.readFile(absolute(key, tileset.image)) }
  }

  const save = async (key: TilesetKey, contents: TilesetContents): Promise<TilesetContents> => {
    const tileset = { ...contents.tileset, updatedAt: now().toISOString() }
    await writeDocument(storage, tilesetSchema, jsonPath(key), tileset)
    return { ...contents, tileset }
  }

  const assertIndex = (tileset: Tileset, index: number): void => {
    const { columns, rows } = tilesetGrid(tileset)
    if (!Number.isInteger(index) || index < 0 || index >= columns * rows) {
      throw new AppError("not-found", "指定したマスが見つかりません。")
    }
  }

  const putTile = (tiles: readonly Tile[], tile: Tile): Tile[] =>
    [...tiles.filter(({ index }) => index !== tile.index), tile].toSorted(
      (a, b) => a.index - b.index,
    )

  return {
    load,

    addTileImage: (key, index, png, info) =>
      serialize(async () => {
        const { tileset, atlas } = await load(key)
        assertIndex(tileset, index)
        const result = await images.putTile(atlas, png, index, tileset.tileSize, signal)
        const current = tileset.tiles.find((tile) => tile.index === index)
        const variants = [...(current?.variants ?? [])]
        const add = async (bytes: Uint8Array): Promise<string> => {
          const path = tileImagePath(key.id, index, variants.length)
          await storage.writeFile(absolute(key, path), bytes)
          variants.push(path)
          return path
        }
        // 取り込んだアトラスの画像は、置き換える前に個別の画像として残す。
        if (variants.length === 0 && result.previous) await add(result.previous)
        const image = await add(png)
        await storage.writeFile(absolute(key, tileset.image), result.atlas)
        const tiles = putTile(tileset.tiles, { index, ...info, image, variants })
        return save(key, { tileset: { ...tileset, tiles }, atlas: result.atlas })
      }),

    selectTileImage: (key, index, image) =>
      serialize(async () => {
        const { tileset, atlas } = await load(key)
        const tile = tileset.tiles.find((value) => value.index === index)
        if (!tile?.variants.includes(image)) {
          throw new AppError("not-found", "指定した画像が見つかりません。")
        }
        const png = await storage.readFile(absolute(key, image))
        const result = await images.putTile(atlas, png, index, tileset.tileSize, signal)
        await storage.writeFile(absolute(key, tileset.image), result.atlas)
        const tiles = putTile(tileset.tiles, { ...tile, image })
        return save(key, { tileset: { ...tileset, tiles }, atlas: result.atlas })
      }),

    updateTile: (key, index, { category, connection }) =>
      serialize(async () => {
        const { tileset, atlas } = await load(key)
        assertIndex(tileset, index)
        const current = tileset.tiles.find((tile) => tile.index === index)
        const base = current ?? { index, prompt: "", image: null, variants: [] }
        const tiles = putTile(tileset.tiles, { ...base, category, connection })
        return save(key, { tileset: { ...tileset, tiles }, atlas })
      }),

    addRow: (key) =>
      serialize(async () => {
        const { tileset, atlas } = await load(key)
        const enlarged = await images.addRow(atlas, tileset.tileSize, signal)
        const { width, height } = tileset.size
        const size = { width, height: height + tileset.tileSize }
        await storage.writeFile(absolute(key, tileset.image), enlarged)
        return save(key, { tileset: { ...tileset, size }, atlas: enlarged })
      }),
  }
}
