import { style } from "@vanilla-extract/css"
import { theme } from "../styles/theme.css"

export const picture = style({
  display: "inline-block",
  flex: "none",
  imageRendering: "pixelated",
  verticalAlign: "middle",
})

export const pairs = style({ display: "flex", flexWrap: "wrap", gap: theme.space.m })

export const seam = style({
  display: "flex",
  alignItems: "center",
  gap: theme.space.s,
  padding: theme.space.xs,
  border: `1px solid ${theme.color.border}`,
  borderRadius: theme.radius,
  background: "transparent",
  cursor: "pointer",
  ":hover": { background: theme.color.raised },
})

export const joined = style({ display: "flex", lineHeight: 0 })
export const stacked = style([joined, { flexDirection: "column" }])

export const neighbors = style({
  display: "grid",
  gridTemplateColumns: "auto minmax(0, 1fr)",
  alignItems: "center",
  gap: theme.space.s,
})
