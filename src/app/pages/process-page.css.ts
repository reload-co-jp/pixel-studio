import { style } from "@vanilla-extract/css"
import { theme } from "../styles/theme.css"

const NARROW = "(max-width: 1100px)"

export const main = style({
  display: "grid",
  gridTemplateRows: "minmax(0, 1fr) auto",
  minWidth: 0,
  minHeight: 0,
})

export const comparison = style({
  display: "grid",
  gridTemplateColumns: "1fr 1fr",
  minHeight: 0,
  "@media": { [NARROW]: { gridTemplateColumns: "minmax(0, 1fr)", gridAutoRows: "minmax(320px, 1fr)" } },
})

export const pane = style({
  display: "grid",
  gridTemplateRows: "auto minmax(0, 1fr)",
  minWidth: 0,
  minHeight: 0,
  borderRight: `1px solid ${theme.color.border}`,
})

export const paneTitle = style({ padding: `${theme.space.s} ${theme.space.m} 0` })

export const report = style({
  display: "grid",
  gap: theme.space.xs,
  padding: theme.space.m,
  borderTop: `1px solid ${theme.color.border}`,
  background: theme.color.surface,
  minHeight: 88,
})
