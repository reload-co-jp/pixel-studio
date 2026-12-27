import type { Animation } from "../../domain/animation/animation"
import type { FrameWarning } from "../../services/animation/check-frames"
import { useImageUrl } from "../hooks/use-image-url"
import { checkerboard } from "../styles/common.css"
import * as styles from "./frame-list.css"

export const WARNING_LABELS: Record<FrameWarning, string> = {
  canvas: "サイズが違う",
  empty: "何も描かれていない",
  edge: "端に接している",
  scale: "大きさが基準と違う",
}

const FrameImage = ({ projectId, path }: { projectId: string; path: string }) => {
  const { url } = useImageUrl(projectId, path)
  return url && <img className={styles.image} src={url} alt="" />
}

type Props = {
  projectId: string
  animation: Animation
  warnings: FrameWarning[][]
  /** 生成中のフレームの番号。 */
  pending: readonly number[]
  selected: number
  onSelect: (index: number) => void
}

export const FrameList = ({
  projectId,
  animation,
  warnings,
  pending,
  selected,
  onSelect,
}: Props) => (
  <ul className={styles.list}>
    {animation.frames.map(({ image }, index) => (
      <li key={index}>
        <button
          type="button"
          className={styles.frame}
          aria-label={`フレーム${index + 1}`}
          aria-pressed={index === selected}
          onClick={() => onSelect(index)}
        >
          <span className={`${styles.picture} ${checkerboard}`}>
            {pending.includes(index) ? (
              "生成中…"
            ) : image === null ? (
              "未生成"
            ) : (
              <FrameImage projectId={projectId} path={image} />
            )}
          </span>
          <span>{index + 1}</span>
          {warnings[index]?.map((warning) => (
            <span key={warning} className={styles.warning}>
              {WARNING_LABELS[warning]}
            </span>
          ))}
        </button>
      </li>
    ))}
  </ul>
)
