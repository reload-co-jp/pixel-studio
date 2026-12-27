import { style } from "@vanilla-extract/css"
import { theme } from "../styles/theme.css"

export const columns = style({
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(min(320px, 100%), 1fr))",
  alignItems: "start",
  gap: theme.space.l,
})

export const tabs = style({
  display: "flex",
  flexWrap: "wrap",
  gap: theme.space.xs,
})

export const characterSelect = style({ width: "auto", maxWidth: 240 })
