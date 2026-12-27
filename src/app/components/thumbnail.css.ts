import { style } from "@vanilla-extract/css"
import { theme } from "../styles/theme.css"

export const frame = style({
  display: "grid",
  placeItems: "center",
  flex: "none",
  width: 48,
  height: 48,
  overflow: "hidden",
  borderRadius: theme.radius,
})

export const image = style({
  width: "100%",
  height: "100%",
  objectFit: "contain",
  imageRendering: "pixelated",
})
