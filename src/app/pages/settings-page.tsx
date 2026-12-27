import { useEffect, useRef, useState } from "react"
import { version } from "../../../package.json"
import type { AiSettings } from "../../infrastructure/settings/settings-store"
import { PROVIDERS, selectModel } from "../../services/ai/providers"
import { PROJECTS_HREF } from "../hooks/use-hash-route"
import { useRuntime } from "../hooks/use-runtime"
import { useSubmit } from "../hooks/use-submit"
import { button, field, input, muted, notice, row, stack } from "../styles/common.css"
import * as styles from "./settings-page.css"

export const SettingsPage = () => {
  const { settings, storageLabel } = useRuntime()
  const [values, setValues] = useState<AiSettings>(() => {
    const loaded = settings.load()
    return { ...loaded, model: selectModel(loaded).id }
  })
  const [message, setMessage] = useState<string>()
  const { busy, error, submit } = useSubmit()
  const controller = useRef<AbortController>(undefined)
  useEffect(() => () => controller.current?.abort(), [])

  const provider = PROVIDERS[values.provider]
  const change = (next: Partial<AiSettings>): void => {
    setMessage(undefined)
    setValues((previous) => ({ ...previous, ...next }))
  }

  return (
    <main className={styles.page}>
      <a className={styles.back} href={PROJECTS_HREF}>
        プロジェクト一覧へ
      </a>
      <h1>設定</h1>
      <form
        className={stack}
        onSubmit={(event) => {
          event.preventDefault()
          setMessage(undefined)
          void submit(async () => {
            settings.save(values)
            setMessage("保存しました。")
          })
        }}
      >
        <h2>AI Provider</h2>
        <p className={muted}>
          {provider.label}
          を使います。生成時に、プロンプトと参考画像を送信します。利用料金はAPIキーの所有者に請求されます。
        </p>
        <label className={field}>
          モデル
          <select
            className={input}
            value={values.model}
            onChange={(event) => change({ model: event.target.value })}
          >
            {provider.models.map(({ id, label, supportsTransparency }) => (
              <option key={id} value={id}>
                {label}
                {supportsTransparency ? "（背景透過に対応）" : ""}
              </option>
            ))}
          </select>
        </label>
        <label className={field}>
          APIキー
          <input
            className={input}
            type="password"
            autoComplete="off"
            spellCheck={false}
            value={values.apiKey}
            onChange={(event) => change({ apiKey: event.target.value })}
          />
        </label>
        <div>
          <label className={row}>
            <input
              type="checkbox"
              checked={values.rememberKey}
              onChange={(event) => change({ rememberKey: event.target.checked })}
            />
            APIキーをこの端末に保存する
          </label>
          <p className={muted}>
            暗号化せずに保存します。共用の端末では使わないでください。オフの場合は、アプリを閉じると消えます。
          </p>
        </div>
        {error && (
          <p role="alert" className={notice.error}>
            {error}
          </p>
        )}
        {message && <p role="status">{message}</p>}
        <div className={row}>
          <button type="submit" className={button.primary} disabled={busy}>
            保存
          </button>
          <button
            type="button"
            className={button.normal}
            disabled={busy || values.apiKey.trim() === ""}
            onClick={() => {
              setMessage(undefined)
              const { signal } = (controller.current = new AbortController())
              void submit(async () => {
                await provider
                  .create({ apiKey: values.apiKey.trim(), model: values.model })
                  .verify(signal)
                setMessage("接続できました。")
              })
            }}
          >
            {busy ? "確認中…" : "接続を確認"}
          </button>
        </div>
      </form>
      <section className={stack}>
        <h2>アプリケーション情報</h2>
        <dl className={styles.info}>
          <dt>バージョン</dt>
          <dd>{version}</dd>
          <dt>プロジェクトの保存先</dt>
          <dd>{storageLabel}</dd>
        </dl>
      </section>
    </main>
  )
}
