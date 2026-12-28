import { useEffect, useRef, useState } from "react"
import { version } from "../../../package.json"
import type { AiSettings } from "../../infrastructure/settings/settings-store"
import { MAX_CANDIDATES } from "../../schemas/generation"
import { PROVIDER_NAMES, PROVIDERS, selectModel } from "../../services/ai/providers"
import { PROJECTS_HREF } from "../hooks/use-hash-route"
import { useReloadRuntime, useRuntime } from "../hooks/use-runtime"
import { useSubmit } from "../hooks/use-submit"
import { button, field, input, muted, notice, row, stack } from "../styles/common.css"
import * as styles from "./settings-page.css"

const WorkspaceSettings = () => {
  const { workspace } = useRuntime()
  const reload = useReloadRuntime()
  const { busy, error, submit } = useSubmit()
  if (!workspace) {
    return (
      <p className={muted}>
        Web版の保存先は変えられません。プロジェクト画面の「ZIPで書き出す」で、控えを残してください。
      </p>
    )
  }
  return (
    <>
      <p className={muted}>
        保存先を変えても、今あるプロジェクトは元の場所に残り、移動もコピーもしません。保存先を戻すと再び表示されます。移すときは、ZIPで書き出してから、新しい保存先で読み込んでください。
      </p>
      {error && (
        <p role="alert" className={notice.error}>
          {error}
        </p>
      )}
      <div className={row}>
        <button
          type="button"
          className={button.normal}
          disabled={busy}
          onClick={() =>
            void submit(async () => {
              if (await workspace.choose()) reload()
            })
          }
        >
          保存先を選ぶ
        </button>
        {!workspace.isDefault && (
          <button
            type="button"
            className={button.normal}
            disabled={busy}
            onClick={() => {
              workspace.reset()
              reload()
            }}
          >
            標準の保存先に戻す
          </button>
        )}
      </div>
    </>
  )
}

export const SettingsPage = () => {
  const { settings, storageLabel, storageWarning } = useRuntime()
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
        <label className={field}>
          サービス
          <select
            className={input}
            value={values.provider}
            onChange={(event) => {
              const next = PROVIDER_NAMES.find((name) => name === event.target.value)
              if (!next) return
              const { apiKey, rememberKey, model } = settings.load(next)
              change({
                provider: next,
                model: selectModel({ provider: next, model }).id,
                apiKey,
                rememberKey,
              })
            }}
          >
            {PROVIDER_NAMES.map((name) => (
              <option key={name} value={name}>
                {PROVIDERS[name].label}
              </option>
            ))}
          </select>
        </label>
        <p className={muted}>
          生成時に、プロンプトと参考画像を{provider.label}へ送信します。{provider.notice}
          <a className={styles.back} href={provider.keyUrl} target="_blank" rel="noreferrer">
            {provider.keyLabel}を取得
          </a>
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
        {provider.needsAccountId && (
          <label className={field}>
            アカウントID
            <input
              className={input}
              autoComplete="off"
              spellCheck={false}
              required={values.apiKey.trim() !== ""}
              value={values.accountId}
              onChange={(event) => change({ accountId: event.target.value })}
            />
          </label>
        )}
        <label className={field}>
          {provider.keyLabel}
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
            {provider.keyLabel}をこの端末に保存する
          </label>
          <p className={muted}>
            暗号化せずに保存します。共用の端末では使わないでください。オフの場合は、アプリを閉じると消えます。
          </p>
        </div>
        <h2>生成設定</h2>
        <label className={field}>
          最初に選ぶ候補数
          <select
            className={input}
            value={values.candidateCount}
            onChange={(event) => change({ candidateCount: Number(event.target.value) })}
          >
            {Array.from({ length: MAX_CANDIDATES }, (_, index) => index + 1).map((value) => (
              <option key={value} value={value}>
                {value}枚
              </option>
            ))}
          </select>
        </label>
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
            disabled={
              busy ||
              values.apiKey.trim() === "" ||
              (provider.needsAccountId && values.accountId.trim() === "")
            }
            onClick={() => {
              setMessage(undefined)
              const { signal } = (controller.current = new AbortController())
              void submit(async () => {
                await provider
                  .create({
                    apiKey: values.apiKey.trim(),
                    accountId: values.accountId.trim(),
                    model: values.model,
                  })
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
        <h2>保存先</h2>
        <p>{storageLabel}</p>
        {storageWarning && (
          <p role="alert" className={notice.error}>
            {storageWarning}
          </p>
        )}
        <WorkspaceSettings />
      </section>
      <section className={stack}>
        <h2>アプリケーション情報</h2>
        <dl className={styles.info}>
          <dt>バージョン</dt>
          <dd>{version}</dd>
        </dl>
      </section>
    </main>
  )
}
