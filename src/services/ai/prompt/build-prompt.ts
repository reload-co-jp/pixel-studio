import type { Asset } from "../../../domain/asset/asset"
import type { GenerationInput, GenerationKind } from "../../../domain/generation/generation"

const SUBJECTS: Record<GenerationKind, string> = {
  character:
    "a single full-body game character sprite, centered, entirely inside the frame with a small margin",
  object: "a single game object sprite, centered, entirely inside the frame with a small margin",
  background: "a game background scene that fills the whole frame, without characters or UI",
}

/** 生成に引き継ぐ、キャラクターの外見とスタイル。 */
export const describeCharacter = (asset: Asset): string =>
  asset.kind === "character"
    ? [asset.appearance, asset.stylePrompt].filter(Boolean).join("\n")
    : ""

export type PromptContext = {
  /** プロジェクト共通のスタイル。 */
  projectStyle: string
  /** 編集元キャラクターの外見とスタイル。 */
  characterNotes: string
  referenceCount: number
}

/** 利用者の入力に、ドット絵として成立させるための条件を加える。 */
export const buildPrompt = (
  input: GenerationInput,
  { projectStyle, characterNotes, referenceCount }: PromptContext,
): string => {
  const { width, height } = input.targetSize
  const editing = input.sourceAssetId !== null
  const otherReferences = referenceCount - (editing ? 1 : 0)
  return [
    `Create pixel art for a game: ${SUBJECTS[input.kind]}.`,
    editing &&
      "The first image is the original sprite. Edit it as described, and keep its design, proportions, position, scale and colors unless the description says otherwise.",
    otherReferences > 0 &&
      `Use the ${editing ? "other " : ""}attached image(s) as visual references.`,
    `Description:\n${input.prompt.trim()}`,
    characterNotes.trim() && `Character notes:\n${characterNotes.trim()}`,
    projectStyle.trim() && `Art style:\n${projectStyle.trim()}`,
    `Draw on a strict ${width}x${height} logical pixel grid, scaled up so that every logical pixel is one uniform square block of a single flat color. No anti-aliasing, blur, gradients or sub-pixel details.`,
    input.palette.length > 0 && `Use only these colors: ${input.palette.join(", ")}.`,
    input.transparent
      ? "The background must be fully transparent, with no shadow, floor or border."
      : input.kind !== "background" && "Use one flat solid background color.",
    "Output exactly one image, without text, labels, watermarks, grid lines or multiple views.",
  ]
    .filter(Boolean)
    .join("\n\n")
}
