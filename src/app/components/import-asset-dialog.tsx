import { useState } from "react"
import { ASSET_KINDS, type AssetInput, type AssetKind, type TileSize } from "../../domain/asset/asset"
import { TILE_SIZES } from "../../schemas/tileset"
import { readPngSize } from "../../services/image/png-info"
import { AppError } from "../../shared/errors"
import { ASSET_KIND_LABELS } from "../labels"
import { field, input } from "../styles/common.css"
import { FormDialog } from "./form-dialog"

type Props = {
  initialKind: AssetKind
  onSubmit: (input: AssetInput, png: Uint8Array) => Promise<void>
  onClose: () => void
}

const readPngFile = async (file: File) => {
  const png = new Uint8Array(await file.arrayBuffer())
  const size = readPngSize(png)
  try {
    // ヘッダーだけ正しい破損ファイルを保存しないよう、ブラウザで一度展開する。
    const bitmap = await createImageBitmap(new Blob([png], { type: "image/png" }))
    bitmap.close()
  } catch (cause) {
    throw new AppError("invalid-image", "画像を展開できません。ファイルが壊れています。", { cause })
  }
  return { png, size }
}

export const ImportAssetDialog = ({ initialKind, onSubmit, onClose }: Props) => {
  const [file, setFile] = useState<File>()
  const [name, setName] = useState("")
  const [kind, setKind] = useState(initialKind)
  const [tileSize, setTileSize] = useState<TileSize>(16)

  const handleSubmit = async (): Promise<void> => {
    if (!file) return
    const { png, size } = await readPngFile(file)
    await onSubmit(
      kind === "tileset" ? { kind, name, size, tileSize } : { kind, name, size },
      png,
    )
  }

  return (
    <FormDialog
      title="PNGを追加"
      submitLabel="追加"
      canSubmit={file !== undefined && name.trim() !== ""}
      onSubmit={handleSubmit}
      onClose={onClose}
    >
      <label className={field}>
        PNGファイル
        <input
          className={input}
          type="file"
          accept="image/png,.png"
          onChange={(event) => {
            const selected = event.target.files?.[0]
            setFile(selected)
            if (selected && name === "") setName(selected.name.replace(/\.png$/i, "").slice(0, 100))
          }}
        />
      </label>
      <label className={field}>
        素材名
        <input
          className={input}
          value={name}
          maxLength={100}
          required
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <label className={field}>
        カテゴリ
        <select
          className={input}
          value={kind}
          onChange={(event) => {
            const next = ASSET_KINDS.find((value) => value === event.target.value)
            if (next) setKind(next)
          }}
        >
          {ASSET_KINDS.map((value) => (
            <option key={value} value={value}>
              {ASSET_KIND_LABELS[value]}
            </option>
          ))}
        </select>
      </label>
      {kind === "tileset" && (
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
      )}
    </FormDialog>
  )
}
