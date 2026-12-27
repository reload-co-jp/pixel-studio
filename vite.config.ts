import { vanillaExtractPlugin } from "@vanilla-extract/vite-plugin"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vitest/config"

export default defineConfig({
  // サブディレクトリにも配置できるよう、相対パスで参照する。
  base: "./",
  plugins: [react(), vanillaExtractPlugin()],
  // Tauriのdev serverが固定ポートを参照するため、別ポートへの自動切り替えを禁止する。
  server: { port: 5173, strictPort: true, watch: { ignored: ["**/src-tauri/**"] } },
  clearScreen: false,
  test: { include: ["src/**/*.test.ts"], environment: "node" },
})
