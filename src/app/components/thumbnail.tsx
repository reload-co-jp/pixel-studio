import { useImageUrl } from "../hooks/use-image-url"
import { checkerboard } from "../styles/common.css"
import * as styles from "./thumbnail.css"

/** 隣に素材名を表示する前提の装飾画像。 */
export const Thumbnail = ({ projectId, path }: { projectId: string; path: string }) => {
  const { url } = useImageUrl(projectId, path)
  return (
    <span className={`${styles.frame} ${checkerboard}`}>
      {url && <img className={styles.image} src={url} alt="" />}
    </span>
  )
}
