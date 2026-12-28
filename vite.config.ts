import { vanillaExtractPlugin } from "@vanilla-extract/vite-plugin"
import react from "@vitejs/plugin-react"
import type { ProxyOptions } from "vite"
import { defineConfig } from "vitest/config"

// Cloudflare APIはCORSに対応していないため、Web版では自分のサーバーを経由させる。
const proxy: Record<string, ProxyOptions> = {
  "/cloudflare-api": {
    target: "https://api.cloudflare.com/client/v4",
    changeOrigin: true,
    rewrite: (path) => path.replace("/cloudflare-api", ""),
    // localhostで動く別のアプリのCookieを送らない。
    configure: (server) => server.on("proxyReq", (request) => request.removeHeader("cookie")),
  },
}

export default defineConfig({
  // サブディレクトリにも配置できるよう、相対パスで参照する。
  base: "./",
  plugins: [react(), vanillaExtractPlugin()],
  // Tauriのdev serverが固定ポートを参照するため、別ポートへの自動切り替えを禁止する。
  server: { port: 5173, strictPort: true, proxy, watch: { ignored: ["**/src-tauri/**"] } },
  preview: { proxy },
  clearScreen: false,
  test: { include: ["src/**/*.test.ts"], environment: "node" },
})
