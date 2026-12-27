import { style } from "@vanilla-extract/css"
import { theme } from "../styles/theme.css"

export const list = style({
  display: "grid",
  gridTemplateColumns: "repeat(auto-fill, minmax(112px, 1fr))",
  gap: theme.space.s,
})

export const frame = style({
  display: "grid",
  gap: theme.space.xs,
  width: "100%",
  padding: theme.space.xs,
  border: `1px solid ${theme.color.border}`,
  borderRadius: theme.radius,
  background: "transparent",
  textAlign: "center",
  cursor: "pointer",
  selectors: {
    "&:hover": { background: theme.color.raised },
    '&[aria-pressed="true"]': { borderColor: theme.color.accent, background: theme.color.raised },
  },
})

export const picture = style({
  display: "grid",
  placeItems: "center",
  aspectRatio: "1",
  overflow: "hidden",
  color: theme.color.background,
  fontSize: 13,
})

export const image = style({
  width: "100%",
  height: "100%",
  objectFit: "contain",
  imageRendering: "pixelated",
})

export const warning = style({ color: theme.color.danger, fontSize: 13 })

export const editor = style({
  display: "grid",
  gap: theme.space.m,
  padding: theme.space.m,
  border: `1px solid ${theme.color.border}`,
  borderRadius: theme.radius,
  background: theme.color.surface,
})
