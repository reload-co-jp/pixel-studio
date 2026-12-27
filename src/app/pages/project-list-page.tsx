import { useCallback, useState } from "react"
import type { Project } from "../../domain/project/project"
import { FormDialog } from "../components/form-dialog"
import { ErrorNotice, IssueList } from "../components/notices"
import { ImportProjectDialog } from "../components/import-project-dialog"
import { ProjectFormDialog } from "../components/project-form-dialog"
import { Thumbnail } from "../components/thumbnail"
import { projectHref, SETTINGS_HREF } from "../hooks/use-hash-route"
import { useLoad } from "../hooks/use-load"
import { useRuntime } from "../hooks/use-runtime"
import { formatDate } from "../labels"
import { button, muted, notice, row, truncate } from "../styles/common.css"
import * as styles from "./project-list-page.css"

export const ProjectListPage = () => {
  const { repository, storageLabel, storageWarning } = useRuntime()
  const { data, error, loading, reload } = useLoad(
    useCallback((signal) => repository.list({ signal }), [repository]),
  )
  const [creating, setCreating] = useState(false)
  const [importing, setImporting] = useState(false)
  const [deleting, setDeleting] = useState<Project>()

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1>Pixel Studio</h1>
          <p className={muted}>保存先：{storageLabel}</p>
        </div>
        <div className={row}>
          <a className={button.normal} href={SETTINGS_HREF}>
            設定
          </a>
          <button type="button" className={button.normal} onClick={() => setImporting(true)}>
            ZIPを読み込む
          </button>
          <button type="button" className={button.primary} onClick={() => setCreating(true)}>
            プロジェクトを作成
          </button>
        </div>
      </header>

      {storageWarning && (
        <p role="alert" className={notice.error}>
          {storageWarning}
        </p>
      )}
      {error !== undefined && <ErrorNotice error={error} onRetry={reload} />}
      {data && <IssueList issues={data.issues} />}
      {loading && !data && <p role="status">プロジェクトを読み込み中…</p>}
      {data?.projects.length === 0 && (
        <p className={notice.empty}>
          プロジェクトはまだありません。最初のプロジェクトを作成してください。
        </p>
      )}

      {data && data.projects.length > 0 && (
        <ul className={styles.list} aria-label="最近使用した順のプロジェクト">
          {data.projects.map(({ project, assetCount, previews }) => (
            <li key={project.id} className={styles.card}>
              <div className={styles.previews}>
                {previews.map(({ id, image }) => (
                  <Thumbnail key={id} projectId={project.id} path={image} />
                ))}
                {assetCount === 0 && <span className={muted}>素材なし</span>}
              </div>
              <a className={`${styles.link} ${truncate}`} href={projectHref(project.id)}>
                {project.name}
              </a>
              <p className={`${muted} ${truncate}`}>{project.description}</p>
              <div className={styles.footer}>
                <span className={muted}>
                  素材{assetCount}件・{formatDate(project.updatedAt)}更新
                </span>
                <button
                  type="button"
                  className={`${button.danger} ${styles.above}`}
                  aria-label={`${project.name}を削除`}
                  onClick={() => setDeleting(project)}
                >
                  削除
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {creating && (
        <ProjectFormDialog
          title="プロジェクトを作成"
          submitLabel="作成"
          onClose={() => setCreating(false)}
          onSubmit={async (input) => {
            const project = await repository.create(input)
            window.location.hash = projectHref(project.id)
          }}
        />
      )}
      {importing && (
        <ImportProjectDialog
          onClose={() => {
            setImporting(false)
            reload()
          }}
        />
      )}
      {deleting && (
        <FormDialog
          title="プロジェクトを削除"
          submitLabel="削除する"
          danger
          onClose={() => setDeleting(undefined)}
          onSubmit={async () => {
            await repository.remove(deleting.id)
            setDeleting(undefined)
            reload()
          }}
        >
          <p>「{deleting.name}」と、含まれるすべての素材を削除します。元に戻せません。</p>
        </FormDialog>
      )}
    </main>
  )
}
