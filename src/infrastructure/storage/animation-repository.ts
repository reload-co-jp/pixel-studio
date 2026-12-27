import {
  type Animation,
  animationDirectory,
  type AnimationFrame,
  type AnimationInput,
  createAnimation,
  frameImagePath,
} from "../../domain/animation/animation"
import { assetDirectory, type Size } from "../../domain/asset/asset"
import { animationSchema } from "../../schemas/animation"
import { AppError } from "../../shared/errors"
import { attempt, projectRoot, readDocument, writeDocument } from "./documents"
import type { StorageAdapter } from "./storage-adapter"

export type AnimationKey = { projectId: string; characterId: string; id: string }
type Settings = Pick<Animation, "name" | "fps" | "loop">
type FrameChange = Partial<Pick<AnimationFrame, "image" | "offsetX" | "offsetY">>

export type AnimationRepository = {
  list(
    projectId: string,
    characterId: string,
    options?: { signal?: AbortSignal },
  ): Promise<{ animations: Animation[]; issues: string[] }>
  /** 画像のないフレームだけを持つアニメーションを作る。 */
  create(
    projectId: string,
    characterId: string,
    input: AnimationInput,
    canvas: Size,
  ): Promise<Animation>
  update(key: AnimationKey, settings: Settings): Promise<Animation>
  /** 画像を追加して使用中にする。以前の画像も残す。 */
  addFrameImage(key: AnimationKey, index: number, png: Uint8Array): Promise<Animation>
  updateFrame(key: AnimationKey, index: number, change: FrameChange): Promise<Animation>
  remove(key: AnimationKey): Promise<void>
}

export const createAnimationRepository = (
  storage: StorageAdapter,
  now: () => Date = () => new Date(),
): AnimationRepository => {
  // 生成中のフレーム追加と利用者の編集が重なっても、互いの変更を消さないよう順番に行う。
  let queue: Promise<unknown> = Promise.resolve()
  const serialize = <T>(operate: () => Promise<T>): Promise<T> => {
    const task = queue.then(operate)
    queue = task.catch(() => undefined)
    return task
  }

  const jsonPath = ({ projectId, characterId, id }: AnimationKey): string =>
    `${projectRoot(projectId)}/${animationDirectory(characterId, id)}/animation.json`

  const read = async (key: AnimationKey): Promise<Animation> => {
    const path = jsonPath(key)
    const animation = await readDocument(storage, animationSchema, path)
    if (animation.id !== key.id) {
      throw new AppError("invalid-data", `${path} のidがフォルダー名と一致しません。`)
    }
    return animation
  }

  const write = async (key: AnimationKey, animation: Animation): Promise<Animation> => {
    await writeDocument(storage, animationSchema, jsonPath(key), animation)
    return animation
  }

  const changeFrame = (
    animation: Animation,
    index: number,
    change: (frame: AnimationFrame) => AnimationFrame,
  ): Animation => ({
    ...animation,
    frames: animation.frames.map((frame, position) => (position === index ? change(frame) : frame)),
  })

  return {
    async list(projectId, characterId, { signal } = {}) {
      const issues: string[] = []
      const animations: Animation[] = []
      const directory = `${projectRoot(projectId)}/${assetDirectory("character", characterId)}/animations`
      for (const entry of await storage.list(directory)) {
        signal?.throwIfAborted()
        if (!entry.isDirectory) continue
        const animation = await attempt(issues, () =>
          read({ projectId, characterId, id: entry.name }),
        )
        if (animation) animations.push(animation)
      }
      return {
        animations: animations.toSorted((a, b) => a.createdAt.localeCompare(b.createdAt)),
        issues,
      }
    },

    async create(projectId, characterId, input, canvas) {
      const animation = createAnimation(input, canvas, now())
      return write({ projectId, characterId, id: animation.id }, animation)
    },

    update: (key, { name, fps, loop }) =>
      serialize(async () => write(key, { ...(await read(key)), name: name.trim(), fps, loop })),

    addFrameImage: (key, index, png) =>
      serialize(async () => {
        // 生成中に削除されていた場合は、ここでnot-foundになる。
        const animation = await read(key)
        const frame = animation.frames[index]
        if (!frame) throw new AppError("not-found", "指定したフレームが見つかりません。")
        const image = frameImagePath(key.characterId, key.id, index, frame.variants.length)
        await storage.writeFile(`${projectRoot(key.projectId)}/${image}`, png)
        return write(
          key,
          changeFrame(animation, index, ({ variants }) => ({
            image,
            variants: [...variants, image],
            // 位置の調整は前の画像に合わせたものなので、引き継がない。
            offsetX: 0,
            offsetY: 0,
          })),
        )
      }),

    updateFrame: (key, index, change) =>
      serialize(async () =>
        write(
          key,
          changeFrame(await read(key), index, (frame) => ({ ...frame, ...change })),
        ),
      ),

    remove: (key) =>
      serialize(() =>
        storage.remove(
          `${projectRoot(key.projectId)}/${animationDirectory(key.characterId, key.id)}`,
        ),
      ),
  }
}
