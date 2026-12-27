import { type Tileset, tilesetGrid } from "../../domain/tileset/tileset"
import { checkerboard } from "../styles/common.css"
import { picture } from "./tile-view.css"

type Props = {
  tileset: Tileset
  url: string
  index: number
  scale: number
  label?: string
}

/** アトラスから1マスだけを表示する。 */
export const TilePicture = ({ tileset, url, index, scale, label }: Props) => {
  const { columns } = tilesetGrid(tileset)
  const { size, tileSize } = tileset
  const side = tileSize * scale
  return (
    <span className={checkerboard} style={{ lineHeight: 0 }}>
      <span
        className={picture}
        role={label ? "img" : undefined}
        aria-label={label}
        style={{
          width: side,
          height: side,
          backgroundImage: `url(${url})`,
          backgroundSize: `${size.width * scale}px ${size.height * scale}px`,
          backgroundPosition: `${-(index % columns) * side}px ${-Math.floor(index / columns) * side}px`,
        }}
      />
    </span>
  )
}
