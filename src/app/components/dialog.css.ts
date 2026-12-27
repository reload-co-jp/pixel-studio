import { style } from "@vanilla-extract/css"
import { theme } from "../styles/theme.css"

export const dialog = style({
  width: "min(480px, calc(100vw - 32px))",
  maxHeight: "calc(100vh - 32px)",
  overflow: "auto",
  padding: theme.space.l,
  border: `1px solid ${theme.color.border}`,
  borderRadius: theme.radius,
  background: theme.color.surface,
  color: theme.color.text,
  "::backdrop": { background: "rgb(0 0 0 / 0.6)" },
})

export const actions = style({
  display: "flex",
  justifyContent: "flex-end",
  gap: theme.space.s,
})
