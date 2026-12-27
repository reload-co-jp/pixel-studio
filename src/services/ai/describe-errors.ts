import { AppError, toUserMessage } from "../../shared/errors"

/** 生成に失敗した理由を、重複を除いて利用者向けの文章にする。 */
export const describeErrors = (errors: readonly unknown[]): string[] => [
  ...new Set(
    errors.map((error) =>
      error instanceof AppError && error.code === "invalid-image"
        ? "AIがPNGとして読み取れない画像を返しました。再試行してください。"
        : toUserMessage(error),
    ),
  ),
]
