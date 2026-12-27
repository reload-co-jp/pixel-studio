import { style } from "@vanilla-extract/css"
import { theme } from "../styles/theme.css"

const NARROW = "(max-width: 760px)"

export const results = style({
  display: "grid",
  alignContent: "start",
  gap: theme.space.l,
  minWidth: 0,
  overflow: "auto",
  padding: theme.space.m,
})

export const formPanel = style({
  overflow: "auto",
  borderRight: `1px solid ${theme.color.border}`,
  background: theme.color.surface,
  "@media": {
    [NARROW]: { borderRight: "none", borderBottom: `1px solid ${theme.color.border}` },
  },
})

export const workspace = style({
  flex: 1,
  minHeight: 0,
  display: "grid",
  gridTemplateColumns: "340px minmax(0, 1fr)",
  "@media": { [NARROW]: { gridTemplateColumns: "minmax(0, 1fr)" } },
})

export const progress = style({ width: "100%", accentColor: theme.color.accent })

export const historyItem = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: theme.space.s,
  padding: `${theme.space.s} 0`,
  borderTop: `1px solid ${theme.color.border}`,
})

export const historyText = style({ flex: "1 1 200px", minWidth: 0 })
