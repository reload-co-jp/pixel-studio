import { type Tileset, tilesetGrid } from "../../domain/tileset/tileset"
import { SCHEMA_VERSION } from "../../schemas/common"
import { encodeDocument } from "../../schemas/document"
import { tilesetExportSchema } from "../../schemas/tileset"
import type { ExportedFile } from "../exported-file"

/** アトラスのPNGと、各タイルの位置・接続ルールを示すJSONを作る。 */
export const exportTileset = (
  { name, size, tileSize, tiles }: Tileset,
  atlas: Uint8Array<ArrayBuffer>,
  fileName: string,
): ExportedFile[] => {
  const { columns, rows } = tilesetGrid({ size, tileSize })
  const image = `${fileName}.png`
  const json = encodeDocument(
    tilesetExportSchema,
    {
      schemaVersion: SCHEMA_VERSION,
      name,
      image,
      size,
      tileSize,
      columns,
      rows,
      tiles: tiles.map(({ index, category, connection }) => ({
        index,
        x: (index % columns) * tileSize,
        y: Math.floor(index / columns) * tileSize,
        category,
        connection,
      })),
    },
    `${fileName}.json`,
  )
  return [
    { name: image, mimeType: "image/png", bytes: atlas },
    { name: `${fileName}.json`, mimeType: "application/json", bytes: new Uint8Array(json) },
  ]
}
