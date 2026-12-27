import { style } from "@vanilla-extract/css"
import { theme } from "../styles/theme.css"

export const pair = style({
  display: "grid",
  gridTemplateColumns: "1fr 1fr",
  gap: theme.space.s,
})
