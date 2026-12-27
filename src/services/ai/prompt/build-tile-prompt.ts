import { SIDES, type TileCategory, type TileInfo } from "../../../domain/tileset/tileset"

const SUBJECTS: Record<TileCategory, string> = {
  ground: "plain ground",
  grass: "grass",
  dirt: "dirt",
  stone: "stone",
  water: "water",
  wall: "a wall surface",
  building: "a building surface such as roof, planks or bricks",
  road: "a road or paved path",
  decoration: "a single small decorative object",
}

export type TilePromptContext = {
  tileSize: number
  projectStyle: string
  palette: readonly string[]
  /** 再生成するときの追加の指示。 */
  instruction: string
  /** 利用者が指定した参考画像の枚数。画像は先頭から順に渡す。 */
  referenceCount: number
  /** 絵柄を揃えるために渡す、同じタイルセットのタイルの枚数。 */
  neighborCount: number
}

const describeEdges = ({ connection }: TileInfo): string | false => {
  if (!connection) return false
  const terrains = new Set(SIDES.map((side) => connection[side]))
  return terrains.size === 1
    ? "The texture must be seamless: when copies are placed side by side in all four directions, the left edge continues into the right edge and the top edge continues into the bottom edge, with no visible seam."
    : `This is a transition tile between terrains. Terrain at each edge: ${SIDES.map((side) => `${side} edge is ${connection[side]}`).join(", ")}. Each edge must continue naturally into a neighboring tile of that terrain.`
}

export const buildTilePrompt = (
  info: TileInfo,
  {
    tileSize,
    projectStyle,
    palette,
    instruction,
    referenceCount,
    neighborCount,
  }: TilePromptContext,
): string => {
  const standalone = info.connection === null
  return [
    `Create one pixel art game tile: ${SUBJECTS[info.category]}. Top-down 2D game tileset.`,
    info.prompt.trim() && `Description:\n${info.prompt.trim()}`,
    describeEdges(info),
    standalone
      ? "Draw only the object, centered with a small margin."
      : "Fill the entire image edge to edge with the texture. No border, frame, vignette, perspective or lighting gradient.",
    instruction.trim() && `Additional instruction:\n${instruction.trim()}`,
    referenceCount > 0 && `Use the first ${referenceCount} attached image(s) as visual references.`,
    neighborCount > 0 &&
      `The last ${neighborCount} attached image(s) are existing tiles of the same tileset. Match their palette, outline style, detail density and lighting, but do not copy them.`,
    projectStyle.trim() && `Art style:\n${projectStyle.trim()}`,
    `Draw on a strict ${tileSize}x${tileSize} logical pixel grid, scaled up so that every logical pixel is one uniform square block of a single flat color. No anti-aliasing, blur or gradients.`,
    palette.length > 0 && `Use only these colors: ${palette.join(", ")}.`,
    standalone &&
      "The background must be fully transparent, or one flat solid color that does not appear in the object.",
    "Output exactly one tile, not a sheet, without text or grid lines.",
  ]
    .filter(Boolean)
    .join("\n\n")
}
