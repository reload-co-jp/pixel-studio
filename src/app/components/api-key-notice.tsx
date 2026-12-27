import { SETTINGS_HREF } from "../hooks/use-hash-route"
import { notice } from "../styles/common.css"
import { back } from "../pages/project-page.css"

export const ApiKeyNotice = () => (
  <p role="alert" className={notice.error}>
    生成にはAPIキーが必要です。
    <a className={back} href={SETTINGS_HREF}>
      設定画面でAPIキーを登録
    </a>
  </p>
)
