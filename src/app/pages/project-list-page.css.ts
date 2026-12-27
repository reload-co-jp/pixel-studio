import { style } from "@vanilla-extract/css"
import { theme } from "../styles/theme.css"

export const page = style({
  display: "grid",
  gap: theme.space.l,
  maxWidth: 1080,
  margin: "0 auto",
  padding: theme.space.l,
})

export const header = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  justifyContent: "space-between",
  gap: theme.space.m,
})

export const list = style({
  display: "grid",
  gridTemplateColumns: "repeat(auto-fill, minmax(min(280px, 100%), 1fr))",
  gap: theme.space.m,
})

export const card = style({
  position: "relative",
  display: "grid",
  gridTemplateRows: "48px auto 1fr auto",
  gap: theme.space.s,
  minWidth: 0,
  padding: theme.space.m,
  border: `1px solid ${theme.color.border}`,
  borderRadius: theme.radius,
  background: theme.color.surface,
  ":hover": { borderColor: theme.color.accent },
})

export const previews = style({ display: "flex", alignItems: "center", gap: theme.space.s })

/** カード全体をクリックできるよう、リンクの領域を広げる。 */
export const link = style({
  color: "inherit",
  fontSize: 16,
  fontWeight: 600,
  textDecoration: "none",
  "::after": { content: "", position: "absolute", inset: 0 },
})

export const footer = style({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: theme.space.s,
})

export const above = style({ position: "relative", zIndex: 1 })
