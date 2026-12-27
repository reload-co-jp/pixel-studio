import type { ReactNode } from "react"
import type { Generation } from "../../domain/generation/generation"
import { useImageUrl } from "../hooks/use-image-url"
import { processHref } from "../hooks/use-hash-route"
import { button, checkerboard, muted, notice, row } from "../styles/common.css"
import * as styles from "./candidate-grid.css"

const ImageCard = ({
  projectId,
  path,
  label,
  children,
}: {
  projectId: string
  path: string
  label: string
  children?: ReactNode
}) => {
  const { url, error } = useImageUrl(projectId, path)
  return (
    <figure className={styles.card}>
      <div className={`${styles.frame} ${checkerboard}`}>
        {url && <img className={styles.image} src={url} alt={label} />}
      </div>
      {error && (
        <p role="alert" className={notice.error}>
          {error}
        </p>
      )}
      <figcaption className={styles.caption}>
        <span>{label}</span>
        {children}
      </figcaption>
    </figure>
  )
}

type Props = {
  projectId: string
  generation: Generation
  /** 現在プロジェクトにある素材のID。削除済みの素材は保存済みとして扱わない。 */
  assetIds: ReadonlySet<string>
  disabled: boolean
  onSave: (index: number) => void
}

export const CandidateGrid = ({ projectId, generation, assetIds, disabled, onSave }: Props) => {
  const source = generation.sourceAssetId === null ? undefined : generation.references[0]
  return (
    <div className={styles.grid}>
      {source && <ImageCard projectId={projectId} path={source} label="元画像" />}
      {generation.candidates.map(({ image, assetId }, index) => (
        <ImageCard key={image} projectId={projectId} path={image} label={`候補${index + 1}`}>
          {assetId !== null && assetIds.has(assetId) ? (
            <span className={muted}>素材に保存済み</span>
          ) : (
            !disabled && (
              <div className={row}>
                <button
                  type="button"
                  className={button.normal}
                  aria-label={`候補${index + 1}をそのまま保存`}
                  onClick={() => onSave(index)}
                >
                  そのまま保存
                </button>
                <a
                  className={button.primary}
                  aria-label={`候補${index + 1}を整形して保存`}
                  href={processHref(projectId, {
                    type: "candidate",
                    generationId: generation.id,
                    index,
                  })}
                >
                  整形して保存
                </a>
              </div>
            )
          )}
        </ImageCard>
      ))}
    </div>
  )
}
