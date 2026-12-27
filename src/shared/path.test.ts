import { expect, test } from "vitest"
import { isSafeRelativePath } from "./path"

test.each(["project.json", "characters/a-1/base.png"])("%s は許可する", (path) => {
  expect(isSafeRelativePath(path)).toBe(true)
})

test.each(["", "/etc/passwd", "../a", "a/../b", "a//b", "a/", "./a", "C:/a", "a\\b", "a\0b"])(
  "%j は拒否する",
  (path) => {
    expect(isSafeRelativePath(path)).toBe(false)
  },
)
