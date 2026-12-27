import { style } from "@vanilla-extract/css"
import { theme } from "../styles/theme.css"

export const swatch = style({
  width: 20,
  height: 20,
  border: `1px solid ${theme.color.control}`,
  borderRadius: 2,
})
