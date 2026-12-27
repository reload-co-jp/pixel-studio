import { createGlobalTheme, globalStyle } from "@vanilla-extract/css"

export const theme = createGlobalTheme(":root", {
  color: {
    background: "#16181f",
    surface: "#1f222c",
    raised: "#2a2e3b",
    border: "#3c4152",
    control: "#7d849b",
    text: "#eceef5",
    muted: "#a9afc3",
    accent: "#5eead4",
    onAccent: "#0d211d",
    danger: "#ff9b8f",
    checkerLight: "#d5d8e0",
    checkerDark: "#b4b9c6",
  },
  space: { xs: "4px", s: "8px", m: "16px", l: "24px", xl: "40px" },
  radius: "4px",
  font: {
    body: 'system-ui, "Hiragino Sans", "Noto Sans JP", "Yu Gothic UI", sans-serif',
    mono: 'ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace',
  },
})

globalStyle("*, *::before, *::after", { boxSizing: "border-box" })
globalStyle("html", { colorScheme: "dark" })
globalStyle("body", {
  margin: 0,
  background: theme.color.background,
  color: theme.color.text,
  fontFamily: theme.font.body,
  fontSize: 14,
  lineHeight: 1.6,
})
globalStyle("h1, h2, h3, p, ul, dl, dd", { margin: 0, padding: 0 })
globalStyle("h1", { fontSize: 20 })
globalStyle("h2", { fontSize: 16 })
globalStyle("ul", { listStyle: "none" })
globalStyle("button, input, textarea, select", { font: "inherit", color: "inherit" })
globalStyle(":focus-visible", { outline: `2px solid ${theme.color.accent}`, outlineOffset: 2 })
