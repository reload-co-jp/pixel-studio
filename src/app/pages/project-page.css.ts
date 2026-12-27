import { style } from "@vanilla-extract/css"
import { theme } from "../styles/theme.css"

const NARROW = "(max-width: 760px)"

export const page = style({
  display: "flex",
  flexDirection: "column",
  height: "100dvh",
  "@media": { [NARROW]: { height: "auto", minHeight: "100dvh" } },
})

export const header = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: theme.space.m,
  padding: `${theme.space.s} ${theme.space.m}`,
  borderBottom: `1px solid ${theme.color.border}`,
  background: theme.color.surface,
})

export const back = style({ color: theme.color.accent })
export const title = style({ flex: 1, minWidth: 0 })
export const messages = style({ padding: theme.space.m })

export const workspace = style({
  flex: 1,
  minHeight: 0,
  display: "grid",
  gridTemplateColumns: "280px minmax(0, 1fr)",
  "@media": { [NARROW]: { gridTemplateColumns: "minmax(0, 1fr)" } },
})

export const sidebar = style({
  display: "flex",
  flexDirection: "column",
  minHeight: 0,
  borderRight: `1px solid ${theme.color.border}`,
  background: theme.color.surface,
  "@media": {
    [NARROW]: { borderRight: "none", borderBottom: `1px solid ${theme.color.border}` },
  },
})

export const filters = style({
  display: "flex",
  flexWrap: "wrap",
  gap: theme.space.xs,
  padding: theme.space.s,
  borderBottom: `1px solid ${theme.color.border}`,
})

export const filter = style({
  padding: `2px ${theme.space.s}`,
  border: "1px solid transparent",
  borderRadius: theme.radius,
  background: "transparent",
  color: theme.color.muted,
  fontSize: 13,
  cursor: "pointer",
  selectors: {
    "&:hover": { background: theme.color.raised },
    '&[aria-pressed="true"]': { borderColor: theme.color.accent, color: theme.color.text },
  },
})

export const assetList = style({ flex: 1, minHeight: 0, overflow: "auto", padding: theme.space.s })

export const assetItem = style({
  display: "flex",
  alignItems: "center",
  gap: theme.space.s,
  width: "100%",
  padding: theme.space.s,
  border: "1px solid transparent",
  borderRadius: theme.radius,
  background: "transparent",
  textAlign: "left",
  cursor: "pointer",
  selectors: {
    "&:hover": { background: theme.color.raised },
    '&[aria-current="true"]': { borderColor: theme.color.accent, background: theme.color.raised },
  },
})

export const assetLabel = style({ display: "grid", minWidth: 0 })

export const main = style({
  display: "grid",
  gridTemplateRows: "minmax(0, 1fr) auto",
  minHeight: 0,
  minWidth: 0,
  "@media": { [NARROW]: { gridTemplateRows: "60vh auto" } },
})

export const details = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  justifyContent: "space-between",
  gap: theme.space.m,
  padding: theme.space.m,
  borderTop: `1px solid ${theme.color.border}`,
  background: theme.color.surface,
})

export const detailText = style({ minWidth: 0, overflowWrap: "anywhere" })
