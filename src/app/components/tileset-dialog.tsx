import { useState } from "react"
import type { AssetInput, TileSize } from "../../domain/asset/asset"
import { MAX_TILES_PER_SIDE, TILE_SIZES } from "../../schemas/tileset"
import { encodePng } from "../../services/image/png"
import { createImage } from "../../services/image/rgba-image"
import { field, input } from "../styles/common.css"
import { FormDialog } from "./form-dialog"
import { NumberField } from "./number-field"

type Props = {
  onSubmit: (input: AssetInput, png: Uint8Array) => Promise<void>
  onClose: () => void
}

const isValidCount = (value: number): boolean =>
  Number.isInteger(value) && value >= 1 && value <= MAX_TILES_PER_SIDE

/** 空のタイルセットを作る。 */
export const TilesetDialog = ({ onSubmit, onClose }: Props) => {
  const [name, setName] = useState("")
  const [tileSize, setTileSize] = useState<TileSize>(16)
  const [columns, setColumns] = useState(8)
  const [rows, setRows] = useState(4)
  return (
    <FormDialog
      title="タイルセットを作成"
      submitLabel="作成"
      canSubmit={name.trim() !== "" && isValidCount(columns) && isValidCount(rows)}
      onSubmit={() => {
        const size = { width: columns * tileSize, height: rows * tileSize }
        return onSubmit(
          { kind: "tileset", name, size, tileSize },
          encodePng(createImage(size.width, size.height)),
        )
      }}
      onClose={onClose}
    >
      <label className={field}>
        タイルセット名
        <input
          className={input}
          value={name}
          maxLength={100}
          required
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <label className={field}>
        タイルサイズ
        <select
          className={input}
          value={tileSize}
          onChange={(event) => {
            const next = TILE_SIZES.find((value) => value === Number(event.target.value))
            if (next) setTileSize(next)
          }}
        >
          {TILE_SIZES.map((value) => (
            <option key={value} value={value}>
              {value}×{value}
            </option>
          ))}
        </select>
      </label>
      <NumberField
        label={`列数（1〜${MAX_TILES_PER_SIDE}）`}
        value={columns}
        min={1}
        max={MAX_TILES_PER_SIDE}
        onChange={setColumns}
      />
      <NumberField
        label={`行数（1〜${MAX_TILES_PER_SIDE}、後から追加できます）`}
        value={rows}
        min={1}
        max={MAX_TILES_PER_SIDE}
        onChange={setRows}
      />
    </FormDialog>
  )
}
