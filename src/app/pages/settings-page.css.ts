import { style } from "@vanilla-extract/css"
import { theme } from "../styles/theme.css"

export const page = style({
  display: "grid",
  gap: theme.space.l,
  maxWidth: 640,
  margin: "0 auto",
  padding: theme.space.l,
})

export const back = style({ color: theme.color.accent, justifySelf: "start" })

export const info = style({
  display: "grid",
  gridTemplateColumns: "auto minmax(0, 1fr)",
  gap: `${theme.space.xs} ${theme.space.m}`,
  overflowWrap: "anywhere",
})
