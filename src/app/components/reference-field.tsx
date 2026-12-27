import type { ReferenceImage } from "../../domain/generation/generation"
import { MAX_REFERENCES } from "../../schemas/generation"
import { useObjectUrl } from "../hooks/use-object-url"
import { useSubmit } from "../hooks/use-submit"
import { readReference } from "../read-reference"
import { checkerboard, field, input, notice } from "../styles/common.css"
import * as styles from "./generation-form.css"

const ReferencePreview = ({
  image,
  label,
  onRemove,
}: {
  image: ReferenceImage
  label: string
  onRemove: () => void
}) => (
  <div className={styles.reference}>
    <img className={`${styles.image} ${checkerboard}`} src={useObjectUrl(image)} alt={label} />
    <button
      type="button"
      className={styles.removeButton}
      aria-label={`${label}を外す`}
      onClick={onRemove}
    >
      外す
    </button>
  </div>
)

type Props = {
  /** 編集元の画像。参考画像と合わせて枚数の上限に数える。 */
  source?: ReferenceImage | undefined
  references: ReferenceImage[]
  onChange: (references: ReferenceImage[]) => void
  onRemoveSource?: () => void
}

export const ReferenceField = ({ source, references, onChange, onRemoveSource }: Props) => {
  const { busy, error, submit } = useSubmit()
  const room = MAX_REFERENCES - references.length - (source ? 1 : 0)
  return (
    <div className={field}>
      <label className={field}>
        参考画像（{source && "編集元を含めて"}
        {MAX_REFERENCES}枚まで）
        <input
          className={input}
          type="file"
          multiple
          accept="image/png,image/jpeg,image/webp"
          disabled={busy || room === 0}
          onChange={(event) => {
            const element = event.target
            const files = [...(element.files ?? [])].slice(0, room)
            void submit(async () => {
              onChange([...references, ...(await Promise.all(files.map(readReference)))])
            }).finally(() => {
              element.value = "" // 同じファイルを選び直せるようにする
            })
          }}
        />
      </label>
      {error && (
        <p role="alert" className={notice.error}>
          {error}
        </p>
      )}
      <div className={styles.references}>
        {source && (
          <ReferencePreview
            image={source}
            label="編集元"
            onRemove={() => onRemoveSource?.()}
          />
        )}
        {references.map((image, index) => (
          <ReferencePreview
            key={index}
            image={image}
            label={`参考画像${index + 1}`}
            onRemove={() => onChange(references.filter((value) => value !== image))}
          />
        ))}
      </div>
    </div>
  )
}
