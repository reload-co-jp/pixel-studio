import { style } from "@vanilla-extract/css"
import { theme } from "../styles/theme.css"

export const grid = style({
  display: "grid",
  gridTemplateColumns: "repeat(auto-fill, minmax(min(260px, 100%), 1fr))",
  gap: theme.space.m,
})

export const card = style({ display: "grid", gap: theme.space.s, margin: 0 })

export const frame = style({
  display: "grid",
  placeItems: "center",
  aspectRatio: "1",
  overflow: "hidden",
  borderRadius: theme.radius,
})

export const image = style({
  width: "100%",
  height: "100%",
  objectFit: "contain",
  imageRendering: "pixelated",
})

export const caption = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  justifyContent: "space-between",
  gap: theme.space.s,
  minHeight: 34,
})
