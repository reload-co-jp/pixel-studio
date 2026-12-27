import { beforeEach, expect, test } from "vitest"
import { createSettingsStore } from "./settings-store"

const createStorage = (): Storage => {
  const values = new Map<string, string>()
  return {
    get length() {
      return values.size
    },
    clear: () => values.clear(),
    getItem: (key) => values.get(key) ?? null,
    key: (index) => [...values.keys()][index] ?? null,
    removeItem: (key) => void values.delete(key),
    setItem: (key, value) => void values.set(key, value),
  }
}

let persistent: Storage
let session: Storage
beforeEach(() => {
  persistent = createStorage()
  session = createStorage()
})
const base = { provider: "gemini", model: "m", apiKey: " secret ", candidateCount: 3 } as const

test("保存を選んだAPIキーは、再起動後も残る", () => {
  createSettingsStore(persistent, session).save({ ...base, rememberKey: true })
  expect(createSettingsStore(persistent, createStorage()).load()).toEqual({
    ...base,
    apiKey: "secret",
    rememberKey: true,
  })
})

test("保存を選ばないAPIキーは永続化せず、以前の保存分も消す", () => {
  const store = createSettingsStore(persistent, session)
  store.save({ ...base, rememberKey: true })
  store.save({ ...base, rememberKey: false })
  expect(store.load()).toMatchObject({ apiKey: "secret", rememberKey: false })
  expect(createSettingsStore(persistent, createStorage()).load().apiKey).toBe("")
})

test("壊れた設定は既定値として扱う", () => {
  persistent.setItem("pixel-studio:settings", "{")
  expect(createSettingsStore(persistent, session).load()).toMatchObject({ provider: "gemini", apiKey: "" })
})

test("候補数のない以前の設定も読み込む", () => {
  const previous = { schemaVersion: 1, provider: "gemini", model: "m" }
  persistent.setItem("pixel-studio:settings", JSON.stringify(previous))
  expect(createSettingsStore(persistent, session).load()).toMatchObject({
    model: "m",
    candidateCount: 2,
  })
})
