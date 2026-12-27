import { style, styleVariants } from "@vanilla-extract/css"
import { theme } from "./theme.css"

const buttonBase = style({
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  minHeight: 34,
  padding: `0 ${theme.space.m}`,
  border: `1px solid ${theme.color.control}`,
  borderRadius: theme.radius,
  background: "transparent",
  color: theme.color.text,
  textDecoration: "none",
  whiteSpace: "nowrap",
  cursor: "pointer",
  selectors: {
    "&:hover:not(:disabled)": { background: theme.color.raised },
    "&:disabled": { opacity: 0.5, cursor: "not-allowed" },
  },
})

export const button = styleVariants({
  normal: [buttonBase],
  primary: [
    buttonBase,
    {
      background: theme.color.accent,
      borderColor: theme.color.accent,
      color: theme.color.onAccent,
      fontWeight: 600,
      selectors: { "&:hover:not(:disabled)": { background: "#8af3e2" } },
    },
  ],
  danger: [buttonBase, { borderColor: theme.color.danger, color: theme.color.danger }],
})

export const row = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: theme.space.s,
})
export const stack = style({ display: "grid", gap: theme.space.m })
export const muted = style({ color: theme.color.muted, fontSize: 13 })
export const numeric = style({ fontFamily: theme.font.mono, fontSize: 13 })
export const truncate = style({
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
})

export const field = style({ display: "grid", gap: theme.space.xs })
export const input = style({
  width: "100%",
  padding: theme.space.s,
  border: `1px solid ${theme.color.control}`,
  borderRadius: theme.radius,
  background: theme.color.background,
})

export const notice = styleVariants({
  error: {
    padding: theme.space.m,
    borderRadius: theme.radius,
    border: `1px solid ${theme.color.danger}`,
    background: theme.color.surface,
    overflowWrap: "anywhere",
  },
  empty: {
    display: "grid",
    justifyItems: "center",
    alignContent: "center",
    gap: theme.space.m,
    padding: theme.space.xl,
    color: theme.color.muted,
    textAlign: "center",
  },
})

/** 透明部分を示すチェッカーボード。 */
export const checkerboard = style({
  backgroundColor: theme.color.checkerLight,
  backgroundImage: `conic-gradient(${theme.color.checkerDark} 25%, transparent 0 50%, ${theme.color.checkerDark} 0 75%, transparent 0)`,
  backgroundSize: "16px 16px",
})
